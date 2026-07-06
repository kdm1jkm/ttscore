import assert from "node:assert/strict";
import test from "node:test";
import {
  hasValidDisplayNameLength,
  normalizedDisplayName,
} from "../src/lib/room-rules.ts";

test("display name normalization trims before length validation", () => {
  const name = normalizedDisplayName("  AA  ");

  assert.equal(name, "AA");
  assert.equal(hasValidDisplayNameLength(name), true);
});
