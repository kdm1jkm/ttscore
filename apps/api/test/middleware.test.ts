import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import type { InternalNotifyBody } from "@ttscore/protocol/http/internal";
import { tokensMatch } from "../src/middleware/auth.ts";
import { createRateLimiter } from "../src/middleware/rate-limit.ts";
import { createHttpNotifier } from "../src/notify.ts";
import { createTestContext, internalToken } from "./helpers.ts";

describe("rate limiting", () => {
  test("returns 429 with Retry-After and apiErrorSchema after the limit", async () => {
    let now = 1_000_000;
    const ctx = createTestContext({
      rateLimit: {
        now: () => now,
        limits: { "room:create": { max: 2, windowMs: 60_000 } },
      },
    });
    try {
      const create = () =>
        ctx.request("POST", "/api/rooms", { kind: "blank", name: "" });
      assert.equal((await create()).status, 201);
      assert.equal((await create()).status, 201);
      const limited = await create();
      assert.equal(limited.status, 429);
      assert.equal(limited.headers.get("retry-after"), "60");
      assert.equal(
        apiErrorSchema.parse(await limited.json()).error.code,
        "rate_limited",
      );
      now += 60_000;
      assert.equal((await create()).status, 201);
    } finally {
      ctx.cleanup();
    }
  });

  test("keys resource writes by access code", async () => {
    const ctx = createTestContext({
      eventsAndCompetitionsEnabled: true,
      rateLimit: {
        limits: { "resource:event-write": { max: 1, windowMs: 60_000 } },
      },
    });
    try {
      const patch = (code: string) =>
        ctx.request("PATCH", `/api/events/${code}`, {
          expectedRevision: 1,
          name: "x",
        });
      assert.equal((await patch("A".repeat(22))).status, 404);
      assert.equal((await patch("A".repeat(22))).status, 429);
      assert.equal((await patch("B".repeat(22))).status, 404);
    } finally {
      ctx.cleanup();
    }
  });

  test("uses the first x-forwarded-for hop only when TRUST_PROXY is on", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" });
    assert.equal(
      createRateLimiter({ trustProxy: false }).clientKey(headers),
      "direct",
    );
    assert.equal(
      createRateLimiter({ trustProxy: true }).clientKey(headers),
      "203.0.113.5",
    );
    const limiter = createRateLimiter({
      trustProxy: true,
      limits: { "room:create": { max: 1, windowMs: 1000 } },
    });
    assert.equal(limiter.consume("room:create", "a"), null);
    assert.ok((limiter.consume("room:create", "a") ?? 0) > 0);
    assert.equal(limiter.consume("room:create", "b"), null);
  });

  test("can be disabled", () => {
    const limiter = createRateLimiter({
      enabled: false,
      limits: { "room:create": { max: 0, windowMs: 1000 } },
    });
    assert.equal(limiter.consume("room:create", "a"), null);
  });
});

describe("internal bearer auth", () => {
  test("compares tokens in constant time regardless of length", () => {
    assert.equal(tokensMatch("abc", "abc"), true);
    assert.equal(tokensMatch("abc", "abcd"), false);
  });

  test("fails closed when INTERNAL_TOKEN is not configured", async () => {
    const ctx = createTestContext({ config: { internalToken: undefined } });
    try {
      const response = await ctx.request(
        "POST",
        "/internal/access/resolve",
        { code: "A".repeat(22) },
        { authorization: "Bearer undefined" },
      );
      assert.equal(response.status, 401);
    } finally {
      ctx.cleanup();
    }
  });

  test("admin routes fall back to INTERNAL_TOKEN without ADMIN_TOKEN", async () => {
    const ctx = createTestContext();
    try {
      const response = await ctx.internal("POST", "/internal/admin/backup");
      assert.equal(response.status, 503, "authorized but no scheduler");
      const denied = await ctx.request(
        "POST",
        "/internal/admin/backup",
        undefined,
        {
          authorization: `Bearer ${internalToken}x`,
        },
      );
      assert.equal(denied.status, 401);
    } finally {
      ctx.cleanup();
    }
  });
});

describe("HTTP notifier", () => {
  const body: InternalNotifyBody = {
    resource: { kind: "event", id: "0195f8a0-0000-7000-8000-000000000001" },
    revision: 2,
    mutation: "event.name-updated",
  };

  test("posts with the bearer token and retries failures", async () => {
    const requests: Array<{ url: string; init: RequestInit }> = [];
    let attempts = 0;
    const notifier = createHttpNotifier({
      realtimeInternalUrl: "http://realtime.test/",
      internalToken: "secret",
      retryDelaysMs: [1, 1, 1],
      fetch: async (url, init) => {
        requests.push({ url: String(url), init: init ?? {} });
        attempts += 1;
        return new Response(null, { status: attempts < 3 ? 503 : 204 });
      },
    });
    notifier.publish(body);
    await notifier.drain();
    assert.equal(requests.length, 3);
    assert.equal(requests[0].url, "http://realtime.test/internal/notify");
    assert.equal(
      (requests[0].init.headers as Record<string, string>).authorization,
      "Bearer secret",
    );
    assert.deepEqual(JSON.parse(String(requests[0].init.body)), body);
  });

  test("gives up after 3 retries without throwing", async () => {
    const failures: unknown[] = [];
    let attempts = 0;
    const notifier = createHttpNotifier({
      realtimeInternalUrl: "http://realtime.test",
      internalToken: "secret",
      retryDelaysMs: [1, 1, 1],
      fetch: async () => {
        attempts += 1;
        throw new Error("down");
      },
      onFailure: (error) => failures.push(error),
    });
    notifier.publish(body);
    await notifier.drain();
    assert.equal(attempts, 4);
    assert.equal(failures.length, 1);
  });
});
