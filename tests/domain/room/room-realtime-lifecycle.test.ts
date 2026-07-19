import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createSupabaseRoomRealtime } from "../../../src/app/r/[roomCode]/_live/supabase-room-realtime.ts";

const roomCode = "A".repeat(22);

type SessionResult = {
  data: { session: { access_token: string } | null };
  error: unknown;
};

class MockChannel {
  event = "";
  messageCallback?: (message: { payload: unknown }) => void;
  statusCallback?: (status: string, error?: Error) => void;

  on(
    _type: "broadcast",
    filter: { event: string },
    callback: (message: { payload: unknown }) => void,
  ) {
    this.event = filter.event;
    this.messageCallback = callback;
    return this;
  }

  subscribe(callback: (status: string, error?: Error) => void) {
    this.statusCallback = callback;
    return this;
  }

  emitPayload(payload: unknown) {
    this.messageCallback?.({ payload });
  }

  emitStatus(status: string) {
    this.statusCallback?.(status);
  }
}

class MockRealtimeClient {
  channels: MockChannel[] = [];
  channelOptions: Array<{
    config: {
      broadcast: { replay: { limit: 25; since: number } };
      private: true;
    };
  }> = [];
  removed: MockChannel[] = [];
  setAuthTokens: string[] = [];
  anonymousCalls = 0;
  getSessionImpl: () => Promise<SessionResult> = async () => ({
    data: { session: { access_token: "existing-token" } },
    error: null,
  });

  auth = {
    getSession: () => this.getSessionImpl(),
    signInAnonymously: async (): Promise<SessionResult> => {
      this.anonymousCalls += 1;
      return {
        data: { session: { access_token: "anonymous-token" } },
        error: null,
      };
    },
  };

  realtime = {
    setAuth: async (token: string) => {
      this.setAuthTokens.push(token);
    },
  };

  channel(
    _topic: string,
    options: {
      config: {
        broadcast: { replay: { limit: 25; since: number } };
        private: true;
      };
    },
  ) {
    const channel = new MockChannel();
    this.channelOptions.push(options);
    this.channels.push(channel);
    return channel;
  }

  async removeChannel(channel: MockChannel) {
    this.removed.push(channel);
    return "ok";
  }
}

describe("domain / room / room realtime lifecycle", () => {
  test("runtime parsing and actual reconnect use one private channel", async () => {
    const client = new MockRealtimeClient();
    const realtime = createSupabaseRoomRealtime(() => client);
    const events: unknown[] = [];
    let reconnects = 0;
    const unsubscribe = realtime.subscribe(roomCode, {
      onEvent: (event) => events.push(event),
      onReconnect: () => {
        reconnects += 1;
      },
    });
    await flushPromises();

    const channel = client.channels[0];
    assert.ok(channel);
    assert.equal(channel.event, "room:changed");
    assert.deepEqual(client.setAuthTokens, ["existing-token"]);
    assert.equal(client.channelOptions[0]?.config.private, true);
    assert.equal(client.channelOptions[0]?.config.broadcast.replay.limit, 25);
    assert.ok(
      (client.channelOptions[0]?.config.broadcast.replay.since ?? 0) <=
        Date.now(),
    );

    channel.emitStatus("SUBSCRIBED");
    assert.equal(reconnects, 0);
    channel.emitPayload({ invalid: true });
    channel.emitPayload({
      id: "0190f000-0000-4000-8000-000000000099",
      roomCode: "B".repeat(22),
      revision: 2,
      change: { kind: "room.completed", phase: "completed" },
    });
    assert.equal(events.length, 0);

    channel.emitPayload({
      id: "0190f000-0000-4000-8000-000000000099",
      roomCode,
      revision: 2,
      change: { kind: "room.completed", phase: "completed" },
    });
    assert.deepEqual(events, [
      {
        roomCode,
        revision: 2,
        change: { kind: "room.completed", phase: "completed" },
      },
    ]);

    channel.emitStatus("CHANNEL_ERROR");
    channel.emitStatus("SUBSCRIBED");
    assert.equal(reconnects, 1);

    unsubscribe();
    unsubscribe();
    await flushPromises();
    assert.deepEqual(client.removed, [channel]);
  });

  test("unmount while authentication is pending never creates a channel", async () => {
    const client = new MockRealtimeClient();
    const session = deferred<SessionResult>();
    client.getSessionImpl = () => session.promise;
    const realtime = createSupabaseRoomRealtime(() => client);

    const unsubscribe = realtime.subscribe(roomCode, {
      onEvent: () => {},
      onReconnect: () => {},
    });
    unsubscribe();
    session.resolve({
      data: { session: { access_token: "late-token" } },
      error: null,
    });
    await flushPromises();

    assert.equal(client.channels.length, 0);
    assert.equal(client.removed.length, 0);
    assert.equal(client.setAuthTokens.length, 0);
  });

  test("missing sessions use anonymous auth and repeated subscriptions clean up independently", async () => {
    const client = new MockRealtimeClient();
    client.getSessionImpl = async () => ({
      data: { session: null },
      error: null,
    });
    const realtime = createSupabaseRoomRealtime(() => client);
    const first = realtime.subscribe(roomCode, {
      onEvent: () => {},
      onReconnect: () => {},
    });
    const second = realtime.subscribe(roomCode, {
      onEvent: () => {},
      onReconnect: () => {},
    });
    await flushPromises();

    assert.equal(client.anonymousCalls, 2);
    assert.equal(client.channels.length, 2);
    first();
    second();
    await flushPromises();
    assert.deepEqual(client.removed, client.channels);
  });

  function deferred<Value>() {
    let resolve!: (value: Value) => void;
    const promise = new Promise<Value>((next) => {
      resolve = next;
    });
    return { promise, resolve };
  }

  async function flushPromises() {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
});
