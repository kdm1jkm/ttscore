import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { rateLimitBucketKey } from "../../src/server/data/rate-limit-key.ts";

describe("http / rate limit", () => {
  test("rate limit bucket keys cap custom keys", () => {
    const prefix = "a".repeat(256);

    assert.equal(rateLimitBucketKey("scope", `${prefix}1`), `scope:${prefix}`);
    assert.equal(rateLimitBucketKey("scope", `${prefix}2`), `scope:${prefix}`);
  });

  test("rate limit bucket keys include the capped custom key", () => {
    const prefix = "a".repeat(256);

    assert.equal(
      rateLimitBucketKey("scope", `${prefix}suffix`),
      `scope:${prefix}`,
    );
  });
});
