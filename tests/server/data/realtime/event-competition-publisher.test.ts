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
const ownerEventTopic = {
  kind: "event" as const,
  code: "0190f000-0000-7000-8000-000000000207",
};
const getEnvironment = (name: string) =>
  name === "NEXT_PUBLIC_SUPABASE_URL"
    ? "https://example.supabase.co/base"
    : "server-secret";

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
      getEnvironment,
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
      getEnvironment,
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
    const activeTimers = new Set<unknown>();
    let signal: AbortSignal = new AbortController().signal;
    const publisherOptions = {
      clearTimeout: (timer: unknown) => {
        activeTimers.delete(timer);
        clearTimeout(timer as ReturnType<typeof setTimeout>);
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
      getEnvironment,
      setTimeout: (callback: () => void, delay: number) => {
        timerDelays.push(delay);
        const timer = setTimeout(callback, delay);
        activeTimers.add(timer);
        return timer;
      },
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

  test("event competition publisher starts deduplicated own and owner topic requests with identical bodies", async () => {
    const bodies: (BodyInit | null | undefined)[] = [];
    const urls: string[] = [];
    const responseGate = Promise.withResolvers<void>();
    const publisher = createSupabaseEventCompetitionRealtimePublisher({
      fetchImpl: (input, init) => {
        bodies.push(init?.body);
        urls.push(input.toString());
        return responseGate.promise.then(
          () => new Response(null, { status: 202 }),
        );
      },
      getEnvironment,
    });

    const pending = publisher.publish(event, {
      topics: [ownerEventTopic, ownerEventTopic],
    });
    const startedBeforeSettlement = urls.length;
    responseGate.resolve();
    await pending;

    assert.equal(startedBeforeSettlement, 2);
    assert.deepEqual(urls.map((url) => new URL(url).pathname).sort(), [
      "/realtime/v1/api/broadcast/competition%3A0190f000-0000-7000-8000-000000000164/events/event-competition%3Achanged",
      "/realtime/v1/api/broadcast/event%3A0190f000-0000-7000-8000-000000000207/events/event-competition%3Achanged",
    ]);
    assert.deepEqual(bodies, [JSON.stringify(event), JSON.stringify(event)]);
  });

  test("event competition publisher shares one deadline signal across all topic requests", async () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const delays: number[] = [];
    const signals: AbortSignal[] = [];
    try {
      const publisher = createSupabaseEventCompetitionRealtimePublisher({
        fetchImpl: async (_input, init) => {
          const signal = init?.signal ?? new AbortController().signal;
          signals.push(signal);
          return await new Promise<never>((_resolve, reject) =>
            signal.addEventListener("abort", () => reject(signal.reason), {
              once: true,
            }),
          );
        },
        getEnvironment,
        setTimeout: (callback, delay) => {
          delays.push(delay);
          return setTimeout(callback, delay);
        },
      });
      const pending = publisher.publish(event, { topics: [ownerEventTopic] });
      mock.timers.tick(1_000);
      await assert.rejects(pending);

      assert.deepEqual(delays, [1_000]);
      assert.equal(signals.length, 2);
      assert.equal(new Set(signals).size, 1);
    } finally {
      mock.timers.reset();
    }
  });

  test("event competition publisher waits for every topic when one route fails", async () => {
    const responses: PromiseWithResolvers<Response>[] = [];
    const firstResponseConsumed = Promise.withResolvers<void>();
    const publisher = createSupabaseEventCompetitionRealtimePublisher({
      fetchImpl: () => {
        const response = Promise.withResolvers<Response>();
        responses.push(response);
        return response.promise;
      },
      getEnvironment,
    });
    let outcome: "fulfilled" | "rejected" | undefined;
    const observed = publisher
      .publish(event, { topics: [ownerEventTopic] })
      .then(
        () => {
          outcome = "fulfilled";
        },
        () => {
          outcome = "rejected";
        },
      );

    responses[0]?.resolve({
      get ok() {
        firstResponseConsumed.resolve();
        return false;
      },
      status: 502,
    } as Response);
    await firstResponseConsumed.promise;
    const outcomeBeforeSecondSettlement = outcome;
    responses[1]?.resolve(new Response(null, { status: 202 }));
    await observed;

    assert.equal(responses.length, 2);
    assert.equal(outcomeBeforeSecondSettlement, undefined);
    assert.equal(outcome, "rejected");
  });

  test("event competition publisher starts no requests for a pre-aborted caller signal", async () => {
    let requestCount = 0;
    const publisher = createSupabaseEventCompetitionRealtimePublisher({
      fetchImpl: async () => {
        requestCount += 1;
        return new Response(null, { status: 202 });
      },
      getEnvironment,
    });
    const controller = new AbortController();
    controller.abort();

    await assert.rejects(
      publisher.publish(event, { signal: controller.signal }),
    );
    assert.equal(requestCount, 0);
  });
});
