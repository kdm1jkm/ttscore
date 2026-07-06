import assert from "node:assert/strict";
import test from "node:test";
import {
  hasValidDisplayNameLength,
  normalizedDisplayName,
  scheduleMemberCountMessage,
} from "../src/lib/room-rules.ts";

test("display name normalization trims before length validation", () => {
  const name = normalizedDisplayName("  AA  ");

  assert.equal(name, "AA");
  assert.equal(hasValidDisplayNameLength(name), true);
});

test("schedule member count message describes the minimum", () => {
  assert.equal(scheduleMemberCountMessage(), "참가자가 2명 이상 필요합니다.");
});
