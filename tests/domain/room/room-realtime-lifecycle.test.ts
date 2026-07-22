import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createSupabaseRoomRealtime } from "../../../src/app/r/[roomCode]/_live/supabase-room-realtime.ts";

const roomCode = "A".repeat(22);

type SessionResult = {
  data: { session: { access_token: string } | null };
  error: unknown;
};

class MockChannel {
  events: string[] = [];
  messageCallbacks = new Map<string, (message: { payload: unknown }) => void>();
  statusCallback?: (status: string, error?: Error) => void;

  on(
    _type: "broadcast",
    filter: { event: string },
    callback: (message: { payload: unknown }) => void,
  ) {
    this.events.push(filter.event);
    this.messageCallbacks.set(filter.event, callback);
    return this;
  }

  subscribe(callback: (status: string, error?: Error) => void) {
    this.statusCallback = callback;
    return this;
  }

  emitPayload(event: string, payload: unknown) {
    this.messageCallbacks.get(event)?.({ payload });
  }

  emitStatus(status: string) {
    this.statusCallback?.(status);
  }
}

class MockRealtimeClient {
  channels: MockChannel[] = [];
  channelOptions: Array<{
    config: {
      broadcast: { self: true };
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
        broadcast: { self: true };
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
  test("runtime parsing subscribes to three private events without replay", async () => {
    const client = new MockRealtimeClient();
    const realtime = createSupabaseRoomRealtime(() => client);
    const events: unknown[] = [];
    const unsubscribe = realtime.subscribe(roomCode, {
      onEvent: (event) => events.push(event),
    });
    await flushPromises();

    const channel = client.channels[0];
    assert.ok(channel);
    assert.deepEqual(channel.events, [
      "room:provisional",
      "room:authoritative",
      "room:rejected",
    ]);
    assert.deepEqual(client.setAuthTokens, ["existing-token"]);
    assert.equal(client.channelOptions[0]?.config.private, true);
    assert.equal(client.channelOptions[0]?.config.broadcast.self, true);

    channel.emitStatus("SUBSCRIBED");
    channel.emitPayload("room:provisional", { invalid: true });
    channel.emitPayload("room:provisional", {
      status: "provisional",
      mutationId: "0190f000-0000-7000-8000-000000000099",
      roomCode: "B".repeat(22),
      baseRevision: 1,
      change: { kind: "room.completed", phase: "completed" },
    });
    assert.equal(events.length, 0);

    channel.emitPayload("room:provisional", {
      status: "provisional",
      mutationId: "0190f000-0000-7000-8000-000000000099",
      roomCode,
      baseRevision: 1,
      change: { kind: "room.completed", phase: "completed" },
    });
    channel.emitPayload("room:rejected", {
      status: "rejected",
      mutationId: "0190f000-0000-7000-8000-000000000099",
      roomCode,
      baseRevision: 1,
      reason: "conflict",
    });
    assert.equal(events.length, 2);
    assert.equal((events[0] as { status: string }).status, "provisional");
    assert.equal((events[1] as { status: string }).status, "rejected");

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
    });
    const second = realtime.subscribe(roomCode, {
      onEvent: () => {},
    });
    await flushPromises();

    assert.equal(client.anonymousCalls, 2);
    assert.equal(client.channels.length, 2);
    first();
    second();
    await flushPromises();
    assert.deepEqual(client.removed, client.channels);
  });

  test("subscription failures report non-sensitive diagnostic codes", async () => {
    const anonymousFailure = new MockRealtimeClient();
    anonymousFailure.getSessionImpl = async () => ({
      data: { session: null },
      error: null,
    });
    anonymousFailure.auth.signInAnonymously = async () => {
      anonymousFailure.anonymousCalls += 1;
      return { data: { session: null }, error: new Error("disabled") };
    };
    const anonymousDiagnostics: unknown[] = [];
    createSupabaseRoomRealtime(() => anonymousFailure).subscribe(roomCode, {
      onDiagnostic: (diagnostic) => anonymousDiagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();

    assert.deepEqual(anonymousDiagnostics, [{ code: "auth-anonymous" }]);
    assert.equal(anonymousFailure.channels.length, 0);

    const realtimeAuthFailure = new MockRealtimeClient();
    realtimeAuthFailure.realtime.setAuth = async () => {
      throw new Error("bad token");
    };
    const realtimeAuthDiagnostics: unknown[] = [];
    createSupabaseRoomRealtime(() => realtimeAuthFailure).subscribe(roomCode, {
      onDiagnostic: (diagnostic) => realtimeAuthDiagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();

    assert.deepEqual(realtimeAuthDiagnostics, [{ code: "realtime-auth" }]);
    assert.equal(realtimeAuthFailure.channels.length, 0);

    const subscribeFailure = new MockRealtimeClient();
    const subscribeDiagnostics: unknown[] = [];
    createSupabaseRoomRealtime(() => subscribeFailure).subscribe(roomCode, {
      onDiagnostic: (diagnostic) => subscribeDiagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();
    subscribeFailure.channels[0]?.emitStatus("CHANNEL_ERROR");

    assert.deepEqual(subscribeDiagnostics, [
      { code: "subscribe", status: "CHANNEL_ERROR" },
    ]);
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
