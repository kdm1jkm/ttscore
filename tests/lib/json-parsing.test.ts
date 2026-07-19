import assert from "node:assert/strict";
import test from "node:test";
import { parseJsonOrNull } from "../../src/lib/json.ts";

test("JSON parsing helper returns parsed values or null", () => {
  assert.deepEqual(parseJsonOrNull('{"ok":true}'), { ok: true });
  assert.equal(parseJsonOrNull("bad"), null);
});
