import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createSupabaseEventCompetitionRealtime } from "../../../src/app/_resources/event-competition-realtime-client.ts";

const resource = {
  kind: "event" as const,
  code: "0190f000-0000-7000-8000-000000000198",
};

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

  emitStatus(status: string) {
    this.statusCallback?.(status);
  }

  emitPayload(payload: unknown) {
    this.messageCallbacks.get("event-competition:changed")?.({ payload });
  }
}

class MockRealtimeClient {
  channels: MockChannel[] = [];
  removed: MockChannel[] = [];
  topics: string[] = [];
  getSessionImpl: () => Promise<SessionResult> = async () => ({
    data: { session: { access_token: "existing-token" } },
    error: null,
  });

  auth = {
    getSession: () => this.getSessionImpl(),
    signInAnonymously: async (): Promise<SessionResult> => ({
      data: { session: { access_token: "anonymous-token" } },
      error: null,
    }),
  };

  realtime = {
    setAuth: async (_token: string) => undefined,
  };

  channel(topic: string) {
    const channel = new MockChannel();
    this.channels.push(channel);
    this.topics.push(topic);
    return channel;
  }

  async removeChannel(channel: MockChannel) {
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
}

describe("domain / event / realtime lifecycle", () => {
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
    assert.equal(client.removed.length, 2);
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
