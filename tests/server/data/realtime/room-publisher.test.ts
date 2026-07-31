import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, test } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier === "server-only"
      ? {
          shortCircuit: true,
          url: "data:text/javascript,export default {};",
        }
      : nextResolve(specifier, context);
  },
});
const { createSupabaseRoomRealtimePublisher, SupabaseRealtimeBroadcastError } =
  await import("../../../../src/server/data/realtime/room-publisher.ts");

const event = {
  status: "rejected" as const,
  mutationId: "0190f000-0000-7000-8000-000000000099",
  roomCode: "0190f000-0000-7000-8000-000000000010",
  baseRevision: 1,
  reason: "conflict" as const,
};

class FakeTimers {
  private nextId = 1;
  private readonly timers = new Map<
    number,
    { callback: () => void; delayMs: number }
  >();

  readonly clearTimeout = (timer: unknown) => {
    this.timers.delete(timer as number);
  };

  readonly setTimeout = (callback: () => void, delayMs: number) => {
    const id = this.nextId++;
    this.timers.set(id, { callback, delayMs });
    return id;
  };

  fireNext() {
    const next = this.timers.entries().next().value;
    assert.ok(next);
    const [id, timer] = next;
    this.timers.delete(id);
    timer.callback();
    return timer.delayMs;
  }

  size() {
    return this.timers.size;
  }
}

describe("server / realtime / room publisher", () => {
  test("publisher aborts a Broadcast request at the configured deadline", async () => {
    const timers = new FakeTimers();
    let signal: AbortSignal | undefined;
    const publisher = createSupabaseRoomRealtimePublisher({
      clearTimeout: timers.clearTimeout,
      fetchImpl: async (_input, init) => {
        signal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        });
      },
      getEnvironment: (name) =>
        name === "NEXT_PUBLIC_SUPABASE_URL"
          ? "https://example.supabase.co"
          : "server-secret",
      requestTimeoutMs: 2_500,
      setTimeout: timers.setTimeout,
    });

    const pending = publisher.publish(event);
    assert.equal(signal?.aborted, false);
    assert.equal(timers.fireNext(), 2_500);
    await assert.rejects(
      pending,
      (error: unknown) =>
        error instanceof SupabaseRealtimeBroadcastError &&
        error.code === "timeout" &&
        error.status === undefined,
    );
    assert.equal(signal?.aborted, true);
    assert.equal(timers.size(), 0);
  });

  test("successful Broadcast clears its deadline timer", async () => {
    const timers = new FakeTimers();
    const publisher = createSupabaseRoomRealtimePublisher({
      clearTimeout: timers.clearTimeout,
      fetchImpl: async () => new Response(null, { status: 202 }),
      getEnvironment: (name) =>
        name === "NEXT_PUBLIC_SUPABASE_URL"
          ? "https://example.supabase.co"
          : "server-secret",
      requestTimeoutMs: 2_500,
      setTimeout: timers.setTimeout,
    });

    await publisher.publish(event);
    assert.equal(timers.size(), 0);
  });
});
