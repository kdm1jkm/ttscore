import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parseJsonOrNull } from "../../src/lib/json.ts";

describe("lib / json parsing", () => {
  test("JSON parsing helper returns parsed values or null", () => {
    assert.deepEqual(parseJsonOrNull('{"ok":true}'), { ok: true });
    assert.equal(parseJsonOrNull("bad"), null);
  });
});
