import assert from "node:assert/strict";
import test from "node:test";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import { isUnreachableSetScore } from "../../src/match/scoring.ts";

const rule = scoringRuleForFormat("FT2");

test("unreachable set scores are past a decided set without being a valid result", () => {
  for (const [playerAScore, playerBScore] of [
    [11, 15],
    [13, 0],
    [12, 9],
    [17, 13],
  ]) {
    assert.equal(
      isUnreachableSetScore({ playerAScore, playerBScore }, rule),
      true,
      `${playerAScore}-${playerBScore}`,
    );
  }
});

test("unfinished and valid set scores are reachable", () => {
  for (const [playerAScore, playerBScore] of [
    [8, 3],
    [11, 10],
    [11, 11],
    [13, 12],
    [11, 0],
    [12, 10],
    [15, 13],
  ]) {
    assert.equal(
      isUnreachableSetScore({ playerAScore, playerBScore }, rule),
      false,
      `${playerAScore}-${playerBScore}`,
    );
  }
  assert.equal(isUnreachableSetScore({ playerAScore: 15 }, rule), false);
});
