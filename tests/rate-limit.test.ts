import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeRateLimitKey,
  rateLimitBucketKey,
} from "../src/server/rate-limit-key.ts";

test("custom rate limit keys are capped", () => {
  const prefix = "a".repeat(256);

  assert.equal(normalizeRateLimitKey(`${prefix}1`), prefix);
  assert.equal(normalizeRateLimitKey(`${prefix}2`), prefix);
});

test("rate limit bucket keys include the capped custom key", () => {
  const prefix = "a".repeat(256);

  assert.equal(
    rateLimitBucketKey("scope", `${prefix}suffix`),
    `scope:${prefix}`,
  );
});
