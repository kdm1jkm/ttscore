import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, test } from "node:test";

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
    assert.equal(capturedInit.signal, undefined);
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
});
