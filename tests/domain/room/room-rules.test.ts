import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  displayNameInput,
  scheduleMemberCountMessage,
} from "../../../src/domain/room-rules.ts";

describe("domain / room / room rules", () => {
  test("display name input normalizes and reports validation state", () => {
    assert.deepEqual(displayNameInput("  AA  "), {
      displayName: "AA",
      message: "",
      ok: true,
    });
    assert.equal(displayNameInput("A").ok, false);
  });

  test("schedule member count message describes the minimum", () => {
    assert.equal(scheduleMemberCountMessage(), "참가자가 2명 이상 필요합니다.");
  });
});
