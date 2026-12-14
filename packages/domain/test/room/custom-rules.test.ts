import assert from "node:assert/strict";
import { test } from "node:test";
import { isMatchFormat } from "../../src/match/format.ts";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import { paddedSetSlots, visibleSetCount } from "../../src/match/set-window.ts";
import {
  isHandicapFormula,
  matchHandicapFromSkillLevels,
} from "../../src/room/handicap.ts";

test("custom rules accept only canonical, exactly representable positive integers", () => {
  for (const value of [
    "",
    "0",
    "-1",
    "01",
    "1.5",
    "1e2",
    " 3",
    "9007199254740992",
  ]) {
    assert.equal(isMatchFormat(`FT${value}`), false);
    assert.equal(isHandicapFormula(`${value}+1`), false);
  }
  assert.equal(isHandicapFormula("3+2"), false);
  assert.equal(isMatchFormat("FT4503599627370497"), false);
  assert.equal(isMatchFormat("FT4503599627370496"), true);
  const rule = scoringRuleForFormat("FT4503599627370496");
  assert.equal(rule.bestOfSets, Number.MAX_SAFE_INTEGER);
  assert.equal(paddedSetSlots([], rule).length, 7);
  assert.equal(visibleSetCount(rule.bestOfSets, 8), 9);
});

test("custom handicap uses n only for the first level and respects the cap", () => {
  for (const [diff, expected] of [
    [0, 0],
    [1, 3],
    [2, 4],
    [5, 6],
  ]) {
    const settings = { enabled: true, formula: "3+1", maxHandicap: 6 } as const;
    assert.deepEqual(
      matchHandicapFromSkillLevels({
        playerASkillLevel: 3,
        playerBSkillLevel: 3 + diff,
        settings,
      }),
      { playerA: 0, playerB: expected },
    );
  }
});
