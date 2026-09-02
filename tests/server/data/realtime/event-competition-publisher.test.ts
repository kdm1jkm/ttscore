import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, mock, test } from "node:test";

const serverOnlyHook = `
export async function resolve(specifier, context, nextResolve) {
  return specifier === "server-only"
    ? { shortCircuit: true, url: "data:text/javascript,export default {};" }
    : nextResolve(specifier, context);
}
`;
register(
  `data:text/javascript,${encodeURIComponent(serverOnlyHook)}`,
  import.meta.url,
);
const {
  createSupabaseEventCompetitionRealtimePublisher,
  SupabaseEventCompetitionRealtimeBroadcastError,
} = await import(
  "../../../../src/server/data/realtime/event-competition-publisher.ts"
);

const event = {
  resource: {
    kind: "competition" as const,
    code: "0190f000-0000-7000-8000-000000000164",
  },
  revision: 2,
  mutation: "competition.dsl-saved" as const,
};

describe("server / realtime / event competition publisher", () => {
  test("event competition publisher sends the existing encoded private Broadcast request", async () => {
    let capturedInput: string | URL | undefined;
    let capturedInit: RequestInit | undefined;
    const publisher = createSupabaseEventCompetitionRealtimePublisher({
      fetchImpl: async (input, init) => {
        capturedInput = input;
        capturedInit = init;
        return new Response(null, { status: 202 });
      },
      getEnvironment: (name) =>
        name === "NEXT_PUBLIC_SUPABASE_URL"
          ? "https://example.supabase.co/base"
          : "server-secret",
    });

    await publisher.publish(event);

    assert.equal(
      capturedInput?.toString(),
      "https://example.supabase.co/realtime/v1/api/broadcast/competition%3A0190f000-0000-7000-8000-000000000164/events/event-competition%3Achanged?private=true",
    );
    assert.ok(capturedInit);
    assert.equal(capturedInit.method, "POST");
    assert.deepEqual(
      Object.fromEntries(new Headers(capturedInit.headers).entries()),
      {
        apikey: "server-secret",
        authorization: "Bearer server-secret",
        "content-type": "application/json",
      },
    );
    assert.equal(capturedInit.body, JSON.stringify(event));
    assert.ok(capturedInit.signal instanceof AbortSignal);
  });

  test("event competition publisher maps a non-OK response to its typed HTTP error", async () => {
    const publisher = createSupabaseEventCompetitionRealtimePublisher({
      fetchImpl: async () => new Response(null, { status: 502 }),
      getEnvironment: (name) =>
        name === "NEXT_PUBLIC_SUPABASE_URL"
          ? "https://example.supabase.co/base"
          : "server-secret",
    });

    await assert.rejects(
      publisher.publish(event),
      (error: unknown) =>
        error instanceof SupabaseEventCompetitionRealtimeBroadcastError &&
        error.code === "http" &&
        error.status === 502,
    );
  });

  test("event competition publisher aborts a Broadcast request at its deadline", async () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const timerDelays: number[] = [];
    const activeTimers = new Set<
      ReturnType<typeof setTimeout> | number | undefined
    >();
    let signal: AbortSignal = new AbortController().signal;
    const publisherOptions = {
      clearTimeout: (
        timer: ReturnType<typeof setTimeout> | number | undefined,
      ) => {
        activeTimers.delete(timer);
        clearTimeout(timer);
      },
      fetchImpl: async (_input: string | URL, init?: RequestInit) => {
        signal = init?.signal ?? signal;
        return await new Promise<never>((_resolve, reject) => {
          signal.addEventListener(
            "abort",
            () => reject(new DOMException("aborted", "AbortError")),
            { once: true },
          );
        });
      },
      getEnvironment: (name: string) =>
        name === "NEXT_PUBLIC_SUPABASE_URL"
          ? "https://example.supabase.co/base"
          : "server-secret",
      requestTimeoutMs: 1_000,
      setTimeout: (callback: () => void, delay: number) => {
        timerDelays.push(delay);
        const timer = setTimeout(callback, delay);
        activeTimers.add(timer);
        return timer;
      },
    } as Parameters<
      typeof createSupabaseEventCompetitionRealtimePublisher
    >[0] & {
      readonly requestTimeoutMs: number;
    };

    try {
      const publisher =
        createSupabaseEventCompetitionRealtimePublisher(publisherOptions);
      const pending = publisher.publish(event);

      assert.deepEqual(timerDelays, [1_000]);
      assert.equal(activeTimers.size, 1);
      assert.equal(signal.aborted, false);
      mock.timers.tick(1_000);

      await assert.rejects(pending, (error: unknown) => {
        if (
          !(error instanceof SupabaseEventCompetitionRealtimeBroadcastError)
        ) {
          return false;
        }
        return error.code === "timeout";
      });
      assert.equal(signal.aborted, true);
      assert.equal(activeTimers.size, 0);
    } finally {
      mock.timers.reset();
    }
  });
});
