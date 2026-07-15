import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const config = readFileSync("next.config.ts", "utf8");

test("Next development accepts the loopback host used by local verification", () => {
  assert.match(config, /allowedDevOrigins: \["127\.0\.0\.1"/);
});
