import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createSupabaseEventCompetitionRealtime } from "../../../src/app/_resources/event-competition-realtime-client.ts";

// allow: SIZE_OK - lifecycle scenarios share the assigned stateful fake in this test-only file.
const resource = {
  kind: "event" as const,
  code: "0190f000-0000-7000-8000-000000000198",
};

type SessionResult = {
  data: { session: { access_token: string } | null };
  error: unknown;
};

type TestRealtimeChannel = {
  on: (
    type: "broadcast",
    filter: { event: string },
    callback: (message: { payload: unknown }) => void,
  ) => TestRealtimeChannel;
  subscribe: (
    callback: (status: string, error?: Error) => void,
  ) => TestRealtimeChannel;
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

  emitStatus(status: string) {
    this.statusCallback?.(status);
  }

  emitPayload(payload: unknown) {
    this.messageCallbacks.get("event-competition:changed")?.({ payload });
  }
}

class MockRealtimeClient {
  channels: MockChannel[] = [];
  removed: TestRealtimeChannel[] = [];
  topics: string[] = [];
  anonymousCalls = 0;
  authTokens: string[] = [];
  getSessionCalls = 0;
  setAuthCalls = 0;
  getSessionImpl: () => Promise<SessionResult> = async () => ({
    data: { session: { access_token: "existing-token" } },
    error: null,
  });
  signInAnonymouslyImpl: () => Promise<SessionResult> = async () => ({
    data: { session: { access_token: "anonymous-token" } },
    error: null,
  });
  setAuthImpl: (_token: string) => Promise<void> = async () => undefined;

  auth = {
    getSession: () => {
      this.getSessionCalls += 1;
      return this.getSessionImpl();
    },
    signInAnonymously: () => {
      this.anonymousCalls += 1;
      return this.signInAnonymouslyImpl();
    },
  };

  realtime = {
    setAuth: (token: string) => {
      this.setAuthCalls += 1;
      this.authTokens.push(token);
      return this.setAuthImpl(token);
    },
  };

  channel(topic: string) {
    const channel = new MockChannel();
    this.channels.push(channel);
    this.topics.push(topic);
    return channel;
  }

  async removeChannel(channel: TestRealtimeChannel) {
    this.removed.push(channel);
    return "ok";
  }
}

class FakeLifecycle {
  currentTime = 0;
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
    random: () => 0.5,
    setTimeout: (callback: () => void, delayMs: number) => {
      const timer = this.nextTimerId;
      this.nextTimerId += 1;
      this.timers.set(timer, { at: this.currentTime + delayMs, callback });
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

describe("domain / event / realtime lifecycle", () => {
  const pendingAttemptCases = [
    {
      arrange: (client: MockRealtimeClient) => {
        client.getSessionImpl = () => deferred<SessionResult>().promise;
      },
      diagnostic: { code: "auth-session" },
      name: "session lookup",
    },
    {
      arrange: (client: MockRealtimeClient) => {
        client.getSessionImpl = async () => ({
          data: { session: null },
          error: null,
        });
        client.signInAnonymouslyImpl = () => deferred<SessionResult>().promise;
      },
      diagnostic: { code: "auth-anonymous" },
      name: "anonymous sign-in",
    },
    {
      arrange: (client: MockRealtimeClient) => {
        client.setAuthImpl = () => deferred<void>().promise;
      },
      diagnostic: { code: "realtime-auth" },
      name: "realtime Auth setup",
    },
    {
      arrange: (_client: MockRealtimeClient) => undefined,
      diagnostic: { code: "subscribe" },
      name: "silent channel subscription",
    },
  ] as const;

  for (const scenario of pendingAttemptCases) {
    test(`pending ${scenario.name} retries after one attempt deadline`, async () => {
      // Given
      const client = new MockRealtimeClient();
      const lifecycle = new FakeLifecycle();
      const diagnostics: unknown[] = [];
      scenario.arrange(client);
      const unsubscribe = createSupabaseEventCompetitionRealtime(
        () => client,
        lifecycle.dependencies,
      ).subscribe(resource, {
        onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
        onEvent: () => {},
      });
      await flushPromises();
      assert.deepEqual(lifecycle.pendingDelays(), [10_000]);

      // When
      lifecycle.advance(10_000);
      await flushPromises();

      // Then
      assert.deepEqual(diagnostics, [scenario.diagnostic]);
      assert.deepEqual(lifecycle.pendingDelays(), [1_000, 120_000]);
      unsubscribe();
      assert.deepEqual(lifecycle.pendingDelays(), []);
    });
  }

  test("timed-out Auth flights are replaced for retry and resume", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    client.getSessionImpl = () => deferred<SessionResult>().promise;
    const subscription = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(resource, { onEvent: () => {} });
    await flushPromises();
    assert.equal(client.getSessionCalls, 1);

    lifecycle.advance(10_000);
    lifecycle.advance(1_000);
    await flushPromises();
    assert.equal(client.getSessionCalls, 2);

    lifecycle.advance(119_000);
    await flushPromises();
    const callsAtExhaustion = client.getSessionCalls;
    subscription.resume();
    await flushPromises();
    assert.equal(client.getSessionCalls, callsAtExhaustion + 1);

    subscription();
    assert.deepEqual(lifecycle.pendingDelays(), []);
  });

  test("concurrent no-session subscriptions share anonymous and realtime Auth setup", async () => {
    // Given
    const client = new MockRealtimeClient();
    const authSetup = deferred<void>();
    client.getSessionImpl = async () => ({
      data: { session: null },
      error: null,
    });
    client.setAuthImpl = () => authSetup.promise;
    const realtime = createSupabaseEventCompetitionRealtime(() => client);

    // When
    const disposeFirst = realtime.subscribe(resource, { onEvent: () => {} });
    const disposeSecond = realtime.subscribe(resource, { onEvent: () => {} });
    await flushPromises();

    // Then
    assert.deepEqual(
      { anonymous: client.anonymousCalls, auth: client.setAuthCalls },
      { anonymous: 1, auth: 1 },
    );
    authSetup.resolve();
    await flushPromises();
    assert.equal(client.channels.length, 2);
    disposeFirst();
    disposeSecond();
    await flushPromises();
    assert.deepEqual(client.removed, client.channels);
  });

  test("disposing one Auth waiter preserves the flight for remaining subscribers", async () => {
    const client = new MockRealtimeClient();
    const session = deferred<SessionResult>();
    client.getSessionImpl = () => session.promise;
    const realtime = createSupabaseEventCompetitionRealtime(() => client);
    const disposeFirst = realtime.subscribe(resource, { onEvent: () => {} });
    const disposeSecond = realtime.subscribe(resource, { onEvent: () => {} });
    await flushPromises();
    assert.equal(client.getSessionCalls, 1);

    disposeFirst();
    const disposeThird = realtime.subscribe(resource, { onEvent: () => {} });
    await flushPromises();
    const getSessionCallsAfterThirdSubscribe = client.getSessionCalls;

    session.resolve({
      data: { session: { access_token: "shared-token" } },
      error: null,
    });
    await flushPromises();
    assert.equal(client.channels.length, 2);

    disposeSecond();
    disposeThird();
    await flushPromises();
    assert.deepEqual(client.removed, client.channels);
    assert.equal(getSessionCallsAfterThirdSubscribe, 1);
  });

  test("a timed-out staggered waiter starts a replacement flight", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const sessions: Array<ReturnType<typeof deferred<SessionResult>>> = [];
    client.getSessionImpl = () => {
      const session = deferred<SessionResult>();
      sessions.push(session);
      return session.promise;
    };
    const realtime = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    );
    const disposeFirst = realtime.subscribe(resource, { onEvent: () => {} });
    await flushPromises();
    lifecycle.advance(5_000);
    const disposeSecond = realtime.subscribe(resource, { onEvent: () => {} });
    await flushPromises();
    assert.equal(client.getSessionCalls, 1);

    lifecycle.advance(5_000);
    lifecycle.advance(1_000);
    await flushPromises();
    const callsAfterFirstRetry = client.getSessionCalls;

    for (const session of sessions) {
      session.resolve({
        data: { session: { access_token: "replacement-token" } },
        error: null,
      });
    }
    await flushPromises();
    disposeFirst();
    disposeSecond();
    assert.equal(callsAfterFirstRetry, 2);
  });

  test("serialized setAuth applies the replacement token after an invalidated call settles", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const oldSetAuth = deferred<void>();
    client.getSessionImpl = async () => ({
      data: {
        session: {
          access_token:
            client.getSessionCalls === 1 ? "old-token" : "new-token",
        },
      },
      error: null,
    });
    client.setAuthImpl = (token) =>
      token === "old-token" ? oldSetAuth.promise : Promise.resolve();
    const subscription = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(resource, { onEvent: () => {} });
    await flushPromises();
    assert.deepEqual(client.authTokens, ["old-token"]);

    lifecycle.advance(10_000);
    lifecycle.advance(1_000);
    await flushPromises();
    assert.deepEqual(client.authTokens, ["old-token"]);
    assert.equal(client.channels.length, 0);

    oldSetAuth.resolve();
    await flushPromises();
    assert.deepEqual(client.authTokens, ["old-token", "new-token"]);
    assert.equal(client.channels.length, 1);

    subscription();
    await flushPromises();
    assert.deepEqual(client.removed, client.channels);
  });

  test("resume starts one generation after exhaustion unless disposed", async () => {
    // Given
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    let subscribed = 0;
    const subscription = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(resource, {
      onEvent: () => {},
      onSubscribed: () => {
        subscribed += 1;
      },
    });
    await flushPromises();
    client.channels[0]?.emitStatus("CHANNEL_ERROR");
    lifecycle.advance(1_000);
    await flushPromises();
    lifecycle.advance(119_000);
    await flushPromises();
    const channelsAtExhaustion = client.channels.length;
    assert.deepEqual(client.removed, client.channels);

    // When
    assert.equal(typeof subscription.resume, "function");
    subscription.resume();
    await flushPromises();

    // Then
    assert.equal(client.channels.length, channelsAtExhaustion + 1);
    const resumedChannel = client.channels.at(-1);
    assert.ok(resumedChannel);
    resumedChannel.emitStatus("SUBSCRIBED");
    assert.equal(subscribed, 1);
    subscription();
    await flushPromises();
    const channelsAtDisposal = client.channels.length;
    subscription.resume();
    await flushPromises();
    assert.equal(client.channels.length, channelsAtDisposal);
    assert.deepEqual(client.removed, client.channels);
    assert.deepEqual(lifecycle.pendingDelays(), []);
  });

  test("refreshes on subscribe and retries a failed channel", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    let subscribed = 0;
    const diagnostics: unknown[] = [];
    const events: unknown[] = [];
    const unsubscribe = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(resource, {
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: (event) => events.push(event),
      onSubscribed: () => {
        subscribed += 1;
      },
    });
    await flushPromises();

    const first = client.channels[0];
    assert.ok(first);
    assert.deepEqual(client.topics, [`event:${resource.code}`]);
    first.emitStatus("SUBSCRIBED");
    assert.equal(subscribed, 1);

    first.emitStatus("CHANNEL_ERROR");
    first.emitStatus("CLOSED");
    first.emitPayload({
      resource,
      revision: 2,
      mutation: "event.name-updated",
    });
    await flushPromises();
    assert.deepEqual(client.removed, [first]);
    assert.deepEqual(diagnostics, [
      { code: "subscribe", status: "CHANNEL_ERROR" },
    ]);
    assert.equal(events.length, 0);

    lifecycle.advance(1_000);
    await flushPromises();
    const second = client.channels[1];
    assert.ok(second);
    second.emitStatus("SUBSCRIBED");
    assert.equal(subscribed, 2);

    unsubscribe();
    await flushPromises();
    assert.deepEqual(client.removed, [first, second]);
  });

  test("an Event topic accepts only strict observed Competition payloads", async () => {
    // Given
    const linkedCompetitionCode = "0190f000-0000-7000-8000-000000000199";
    const client = new MockRealtimeClient();
    const events: unknown[] = [];
    const diagnostics: unknown[] = [];
    const realtime = createSupabaseEventCompetitionRealtime(() => client);
    const unsubscribe = realtime.subscribe(resource, {
      isObservedResource: (candidate) =>
        candidate.kind === "competition" &&
        candidate.code === linkedCompetitionCode,
      onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      onEvent: (event) => events.push(event),
    });
    await flushPromises();
    const channel = client.channels[0];
    assert.ok(channel);
    const linkedPayload = {
      resource: {
        kind: "competition" as const,
        code: linkedCompetitionCode,
      },
      revision: 4,
      mutation: "competition.name-updated" as const,
    };

    // When
    channel.emitPayload(linkedPayload);
    channel.emitPayload({
      resource: {
        kind: "competition",
        code: "0190f000-0000-7000-8000-000000000200",
      },
      revision: 4,
      mutation: "competition.name-updated",
    });
    channel.emitPayload({ ...linkedPayload, snapshot: { name: "leak" } });
    unsubscribe();

    // Then
    assert.deepEqual(events, [linkedPayload]);
    assert.deepEqual(diagnostics, [{ code: "payload" }]);
  });

  test("exhaustion invalidates a pending retry attempt", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const unsubscribe = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(resource, { onEvent: () => {} });
    await flushPromises();

    client.channels[0]?.emitStatus("CHANNEL_ERROR");
    lifecycle.advance(1_000);
    await flushPromises();
    assert.equal(client.channels.length, 2);

    lifecycle.advance(119_000);
    await flushPromises();
    assert.deepEqual(client.removed, client.channels);
    const channelsAtExhaustion = client.channels.length;
    lifecycle.advance(120_000);
    await flushPromises();
    assert.equal(client.channels.length, channelsAtExhaustion);
    unsubscribe();
  });

  test("disposing while a retry is pending prevents a replacement channel", async () => {
    const client = new MockRealtimeClient();
    const lifecycle = new FakeLifecycle();
    const unsubscribe = createSupabaseEventCompetitionRealtime(
      () => client,
      lifecycle.dependencies,
    ).subscribe(resource, { onEvent: () => {} });
    await flushPromises();

    client.channels[0]?.emitStatus("CHANNEL_ERROR");
    unsubscribe();
    lifecycle.advance(120_000);
    await flushPromises();

    assert.equal(client.channels.length, 1);
    assert.equal(client.removed.length, 1);
  });

  test("Strict Mode setup cleanup setup keeps only the current channel", async () => {
    const client = new MockRealtimeClient();
    const firstSession = deferred<SessionResult>();
    client.getSessionImpl = () => firstSession.promise;
    const realtime = createSupabaseEventCompetitionRealtime(() => client);
    const disposeFirst = realtime.subscribe(resource, { onEvent: () => {} });
    disposeFirst();

    client.getSessionImpl = async () => ({
      data: { session: { access_token: "current-token" } },
      error: null,
    });
    const disposeSecond = realtime.subscribe(resource, { onEvent: () => {} });
    firstSession.resolve({
      data: { session: { access_token: "stale-token" } },
      error: null,
    });
    await flushPromises();

    assert.equal(client.channels.length, 1);
    disposeSecond();
    await flushPromises();
    assert.equal(client.removed.length, 1);
  });

  test("disposing while authentication is pending prevents stale setup", async () => {
    const client = new MockRealtimeClient();
    const session = deferred<SessionResult>();
    client.getSessionImpl = () => session.promise;
    let subscribed = 0;
    const unsubscribe = createSupabaseEventCompetitionRealtime(
      () => client,
    ).subscribe(resource, {
      onEvent: () => {},
      onSubscribed: () => {
        subscribed += 1;
      },
    });

    unsubscribe();
    session.resolve({
      data: { session: { access_token: "late-token" } },
      error: null,
    });
    await flushPromises();

    assert.equal(client.channels.length, 0);
    assert.equal(subscribed, 0);
  });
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
