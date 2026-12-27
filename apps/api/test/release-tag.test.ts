import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { versionResponseSchema } from "@ttscore/protocol/http/version";
import { createReleaseTagResolver } from "../src/release-tag.ts";
import { createTestContext, readJson } from "./helpers.ts";

const deployed = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";

function fakeGitHub(responses: Array<Array<[string, string]> | "error">) {
  const calls: string[] = [];
  const fetchImpl = (async (url: string | URL | Request) => {
    calls.push(String(url));
    const next = responses.shift() ?? [];
    if (next === "error") return new Response("rate limited", { status: 403 });
    return Response.json(
      next.map(([name, sha]) => ({ name, commit: { sha } })),
    );
  }) as typeof fetch;
  return { calls, fetchImpl };
}

describe("release tag resolver", () => {
  test("finds the tag that points at the deployed commit and keeps it", async () => {
    const github = fakeGitHub([
      [
        ["26.12-09", "ffff"],
        ["v26.1227.1", deployed],
      ],
    ]);
    const resolve = createReleaseTagResolver({
      sourceCommit: deployed,
      fetch: github.fetchImpl,
    });

    assert.equal(await resolve(), "v26.1227.1");
    assert.equal(await resolve(), "v26.1227.1");
    assert.equal(github.calls.length, 1);
    assert.match(github.calls[0] ?? "", /repos\/kdm1jkm\/ttscore\/tags/);
  });

  test("matches a short commit sha", async () => {
    const github = fakeGitHub([[["v26.1227.1", deployed]]]);
    const resolve = createReleaseTagResolver({
      sourceCommit: deployed.slice(0, 7),
      fetch: github.fetchImpl,
    });
    assert.equal(await resolve(), "v26.1227.1");
  });

  test("waits before asking again when the tag is missing or GitHub fails", async () => {
    let clock = 0;
    const github = fakeGitHub(["error", [], [["26.12.04", deployed]]]);
    const resolve = createReleaseTagResolver({
      sourceCommit: deployed,
      fetch: github.fetchImpl,
      now: () => clock,
      retryMs: 1_000,
    });

    assert.equal(await resolve(), null);
    clock = 500;
    assert.equal(await resolve(), null);
    assert.equal(github.calls.length, 1);
    clock = 1_000;
    assert.equal(await resolve(), null);
    clock = 2_000;
    assert.equal(await resolve(), "26.12.04");
    assert.equal(github.calls.length, 3);
  });

  test("never calls GitHub without a source commit", async () => {
    const github = fakeGitHub([]);
    const resolve = createReleaseTagResolver({
      sourceCommit: undefined,
      fetch: github.fetchImpl,
    });
    assert.equal(await resolve(), null);
    assert.equal(github.calls.length, 0);
  });
});

describe("GET /api/version", () => {
  test("responds with the resolved release tag", async () => {
    const ctx = createTestContext({ releaseTag: async () => "v26.1227.1" });
    try {
      const response = await ctx.request("GET", "/api/version");
      assert.equal(response.status, 200);
      assert.deepEqual(versionResponseSchema.parse(await readJson(response)), {
        tag: "v26.1227.1",
      });
    } finally {
      ctx.cleanup();
    }
  });

  test("responds with null when no resolver is configured", async () => {
    const ctx = createTestContext();
    try {
      const response = await ctx.request("GET", "/api/version");
      assert.deepEqual(await readJson(response), { tag: null });
    } finally {
      ctx.cleanup();
    }
  });
});
