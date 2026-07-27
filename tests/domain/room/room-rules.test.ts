import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  displayNameInput,
  scheduleMemberCountMessage,
} from "../../../src/domain/room-rules.ts";

describe("domain / room / room rules", () => {
  test("display name input normalizes, accepts one-character and long names, and rejects blanks", () => {
    assert.deepEqual(displayNameInput("  AA  "), {
      displayName: "AA",
      message: "",
      ok: true,
    });
    assert.deepEqual(displayNameInput("A"), {
      displayName: "A",
      message: "",
      ok: true,
    });
    assert.equal(displayNameInput("A".repeat(200)).ok, true);
    assert.deepEqual(displayNameInput("  "), {
      displayName: "",
      message: "참가자 이름을 입력해 주세요.",
      ok: false,
    });
  });

  test("schedule member count message describes the minimum", () => {
    assert.equal(scheduleMemberCountMessage(), "참가자가 2명 이상 필요합니다.");
  });
});
