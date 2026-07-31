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

class FakeLifecycle {
  currentTime = 0;
  randomValue = 0.5;
  private nextTimerId = 1;
  private readonly timers = new Map<
    number,
    { at: number; callback: () => void }
  >();

  readonly dependencies = {
    clearTimeout: (timer: unknown) => {
      this.timers.delete(timer as number);
    },
    now: () => this.currentTime,
    random: () => this.randomValue,
    setTimeout: (callback: () => void, delayMs: number) => {
      const timer = this.nextTimerId;
      this.nextTimerId += 1;
      this.timers.set(timer, {
        at: this.currentTime + delayMs,
        callback,
      });
      return timer;
    },
  };

  advance(delayMs: number) {
    const target = this.currentTime + delayMs;
    for (;;) {
      const next = [...this.timers.entries()]
        .filter(([, timer]) => timer.at <= target)
        .sort((left, right) => left[1].at - right[1].at)[0];
      if (!next) break;

      const [timerId, timer] = next;
      this.currentTime = timer.at;
      this.timers.delete(timerId);
      timer.callback();
    }
    this.currentTime = target;
  }

  pendingDelays() {
    return [...this.timers.values()]
      .map((timer) => timer.at - this.currentTime)
      .sort((left, right) => left - right);
  }
}

describe("domain / room / room realtime lifecycle", () => {
  test("runtime parsing subscribes to three private events without replay", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const realtime = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    );
    const events: unknown[] = [];
    const diagnostics: unknown[] = [];
    let convergenceRequests = 0;
    const unsubscribe = realtime.subscribe(roomCode, {
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: (event) => events.push(event),
      onSnapshotConvergenceRequested: () => {
        convergenceRequests += 1;
      },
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
    assert.equal(convergenceRequests, 1);
    channel.emitPayload("room:provisional", { invalid: true });
    assert.deepEqual(diagnostics, [{ code: "payload" }]);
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

    channel.emitStatus("CHANNEL_ERROR", new Error("socket"));
    lifecycle.advance(1_000);
    await flushPromises();
    const recoveredChannel = client.channels[1];
    assert.ok(recoveredChannel);
    recoveredChannel.emitStatus("SUBSCRIBED");
    assert.equal(convergenceRequests, 2);

    unsubscribe();
    unsubscribe();
    await flushPromises();
    assert.deepEqual(client.removed, [channel, recoveredChannel]);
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

  test("pending session lookup enters retry after the attempt deadline", async () => {
    const client = new MockRealtimeClient();
    const session = deferred<SessionResult>();
    client.getSessionImpl = () => session.promise;
    const lifecycle = new FakeLifecycle();
    const states: string[] = [];
    const diagnostics: unknown[] = [];
    const unsubscribe = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(roomCode, {
      onConnectionState: (state) => states.push(state),
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: () => {},
    });

    assert.deepEqual(states, ["connecting"]);
    lifecycle.advance(10_000);
    await flushPromises();
    assert.deepEqual(states, ["connecting", "retrying"]);
    assert.deepEqual(diagnostics, [{ code: "auth-session" }]);
    assert.deepEqual(lifecycle.pendingDelays(), [1_000, 120_000]);

    session.resolve({
      data: { session: { access_token: "late-token" } },
      error: null,
    });
    await flushPromises();
    assert.equal(client.channels.length, 0);
    unsubscribe();
  });

  test("silent channel subscription enters retry after the attempt deadline", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const states: string[] = [];
    const diagnostics: unknown[] = [];
    const unsubscribe = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(roomCode, {
      onConnectionState: (state) => states.push(state),
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();
    assert.equal(client.channels.length, 1);

    lifecycle.advance(10_000);
    await flushPromises();
    assert.deepEqual(states, ["connecting", "retrying"]);
    assert.deepEqual(diagnostics, [{ code: "subscribe" }]);
    assert.deepEqual(client.removed, client.channels);
    unsubscribe();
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
    const unsubscribeAnonymous = createSupabaseRoomRealtime(
      () => anonymousFailure,
    ).subscribe(roomCode, {
      onDiagnostic: (diagnostic) => anonymousDiagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();

    assert.deepEqual(anonymousDiagnostics, [{ code: "auth-anonymous" }]);
    assert.equal(anonymousFailure.channels.length, 0);
    unsubscribeAnonymous();

    const realtimeAuthFailure = new MockRealtimeClient();
    realtimeAuthFailure.realtime.setAuth = async () => {
      throw new Error("bad token");
    };
    const realtimeAuthDiagnostics: unknown[] = [];
    const unsubscribeRealtimeAuth = createSupabaseRoomRealtime(
      () => realtimeAuthFailure,
    ).subscribe(roomCode, {
      onDiagnostic: (diagnostic) => realtimeAuthDiagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();

    assert.deepEqual(realtimeAuthDiagnostics, [{ code: "realtime-auth" }]);
    assert.equal(realtimeAuthFailure.channels.length, 0);
    unsubscribeRealtimeAuth();

    const subscribeFailure = new MockRealtimeClient();
    const subscribeDiagnostics: unknown[] = [];
    const unsubscribeSubscribe = createSupabaseRoomRealtime(
      () => subscribeFailure,
    ).subscribe(roomCode, {
      onDiagnostic: (diagnostic) => subscribeDiagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();
    subscribeFailure.channels[0]?.emitStatus("CHANNEL_ERROR");

    assert.deepEqual(subscribeDiagnostics, [
      { code: "subscribe", status: "CHANNEL_ERROR" },
    ]);
    unsubscribeSubscribe();
  });

  test("channel failures retry once, clean up, and reset after success", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const states: string[] = [];
    const diagnostics: unknown[] = [];
    const unsubscribe = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(roomCode, {
      onConnectionState: (state) => states.push(state),
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();

    const firstChannel = client.channels[0];
    assert.ok(firstChannel);
    firstChannel.emitStatus("SUBSCRIBED");
    firstChannel.emitStatus("CHANNEL_ERROR");
    firstChannel.emitStatus("CLOSED");
    await flushPromises();

    assert.deepEqual(states, ["connecting", "connected", "retrying"]);
    assert.deepEqual(diagnostics, [
      { code: "subscribe", status: "CHANNEL_ERROR" },
    ]);
    assert.deepEqual(client.removed, [firstChannel]);
    assert.deepEqual(lifecycle.pendingDelays(), [1_000, 120_000]);

    lifecycle.advance(1_000);
    await flushPromises();
    const secondChannel = client.channels[1];
    assert.ok(secondChannel);
    secondChannel.emitStatus("SUBSCRIBED");

    assert.deepEqual(states, [
      "connecting",
      "connected",
      "retrying",
      "connected",
    ]);
    assert.deepEqual(lifecycle.pendingDelays(), []);

    secondChannel.emitStatus("TIMED_OUT");
    assert.deepEqual(lifecycle.pendingDelays(), [1_000, 120_000]);
    unsubscribe();
    assert.deepEqual(lifecycle.pendingDelays(), []);
  });

  test("anonymous authentication failures use the same retry lifecycle", async () => {
    const client = new MockRealtimeClient();
    client.getSessionImpl = async () => ({
      data: { session: null },
      error: null,
    });
    client.auth.signInAnonymously = async () => {
      client.anonymousCalls += 1;
      return { data: { session: null }, error: new Error("disabled") };
    };
    const lifecycle = new FakeLifecycle();
    const states: string[] = [];
    const diagnostics: unknown[] = [];
    const unsubscribe = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(roomCode, {
      onConnectionState: (state) => states.push(state),
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: () => {},
    });
    await flushPromises();

    assert.deepEqual(states, ["connecting", "retrying"]);
    assert.deepEqual(diagnostics, [{ code: "auth-anonymous" }]);
    assert.equal(client.anonymousCalls, 1);
    assert.deepEqual(lifecycle.pendingDelays(), [1_000, 120_000]);

    lifecycle.advance(1_000);
    await flushPromises();
    assert.equal(client.anonymousCalls, 2);
    assert.deepEqual(diagnostics, [
      { code: "auth-anonymous" },
      { code: "auth-anonymous" },
    ]);
    assert.deepEqual(lifecycle.pendingDelays(), [2_000, 119_000]);
    unsubscribe();
  });

  test("retries use exponential delays capped at thirty seconds", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const unsubscribe = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(roomCode, { onEvent: () => {} });
    await flushPromises();

    const expectedDelays = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000];
    for (const expectedDelay of expectedDelays) {
      const channel = client.channels.at(-1);
      assert.ok(channel);
      channel.emitStatus("CHANNEL_ERROR");
      assert.equal(lifecycle.pendingDelays()[0], expectedDelay);
      lifecycle.advance(expectedDelay);
      await flushPromises();
    }

    assert.equal(client.channels.length, expectedDelays.length + 1);
    assert.equal(client.removed.length, expectedDelays.length);
    unsubscribe();
  });

  test("the retry budget expires even while a new attempt is pending", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const states: string[] = [];
    const unsubscribe = createSupabaseRoomRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(roomCode, {
      onConnectionState: (state) => states.push(state),
      onEvent: () => {},
    });
    await flushPromises();

    client.channels[0]?.emitStatus("CHANNEL_ERROR");
    lifecycle.advance(1_000);
    await flushPromises();
    assert.equal(client.channels.length, 2);

    lifecycle.advance(119_000);
    await flushPromises();
    assert.equal(states.at(-1), "exhausted");
    assert.deepEqual(client.removed, client.channels);
    assert.deepEqual(lifecycle.pendingDelays(), []);
    unsubscribe();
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
