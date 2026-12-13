import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  defaultHandicapSettings,
  matchStartingSetScore,
  memberSkillLevelsById,
  normalizeHandicapSettings,
} from "../../src/room/handicap.ts";

const match = {
  player_a_member_id: "strong",
  player_b_member_id: "weak",
};

describe("domain / room / room handicap", () => {
  test("disabled handicap is an atomic variant without unused details", () => {
    assert.deepEqual(defaultHandicapSettings(), { enabled: false });
    assert.deepEqual(
      normalizeHandicapSettings({
        enabled: false,
        formula: "2+1",
        maxHandicap: 9,
      }),
      { enabled: false },
    );
  });

  test("handicap starting score applies only to the weaker player", () => {
    assert.deepEqual(
      matchStartingSetScore({
        match,
        settings: { enabled: true, formula: "1+1", maxHandicap: 5 },
        skillLevelsById: memberSkillLevelsById([
          { id: "strong", displayName: "A", skillLevel: 3 },
          { id: "weak", displayName: "B", skillLevel: 7 },
        ]),
      }),
      { playerAScore: 0, playerBScore: 4 },
    );
  });

  test("handicap starting score respects formula, cap, and equal skill", () => {
    assert.deepEqual(
      matchStartingSetScore({
        match,
        settings: { enabled: true, formula: "2+1", maxHandicap: 3 },
        skillLevelsById: memberSkillLevelsById([
          { id: "strong", displayName: "A", skillLevel: -3 },
          { id: "weak", displayName: "B", skillLevel: 8 },
        ]),
      }),
      { playerAScore: 0, playerBScore: 3 },
    );
    assert.deepEqual(
      matchStartingSetScore({
        match,
        settings: { enabled: true, formula: "1+1", maxHandicap: 6 },
        skillLevelsById: memberSkillLevelsById([
          { id: "strong", displayName: "A", skillLevel: -2 },
          { id: "weak", displayName: "B", skillLevel: 2 },
        ]),
      }),
      { playerAScore: 0, playerBScore: 4 },
    );
    assert.deepEqual(
      matchStartingSetScore({
        match,
        settings: { enabled: true, formula: "2+1", maxHandicap: 5 },
        skillLevelsById: memberSkillLevelsById([
          { id: "strong", displayName: "A", skillLevel: 4 },
          { id: "weak", displayName: "B", skillLevel: 4 },
        ]),
      }),
      { playerAScore: 0, playerBScore: 0 },
    );
  });
});
