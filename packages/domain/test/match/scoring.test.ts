import assert from "node:assert/strict";
import test from "node:test";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import {
  isUnreachableSetScore,
  isValidSetScore,
} from "../../src/match/scoring.ts";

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

test("winBy=1 allows only targetPoints wins and rejects deuce/tie at targetPoints", () => {
  const singlePointWinRule = scoringRuleForFormat("FT2", {
    targetPoints: 11,
    winBy: 1,
  });
  assert.equal(
    isValidSetScore({ playerAScore: 11, playerBScore: 10 }, singlePointWinRule),
    true,
  );
  assert.equal(
    isValidSetScore({ playerAScore: 12, playerBScore: 11 }, singlePointWinRule),
    false,
  );
  assert.equal(
    isUnreachableSetScore(
      { playerAScore: 12, playerBScore: 11 },
      singlePointWinRule,
    ),
    true,
  );
  assert.equal(
    isUnreachableSetScore(
      { playerAScore: 11, playerBScore: 11 },
      singlePointWinRule,
    ),
    true,
  );
});

test("isValidSetScore and isUnreachableSetScore match 1-point increment BFS across point rules", () => {
  for (const targetPoints of [1, 2, 3, 5, 11, 21]) {
    for (const winBy of [1, 2, 3, 4]) {
      const scoringRule = scoringRuleForFormat("FT2", { targetPoints, winBy });
      const limit = Math.max(targetPoints, winBy) + 8;
      const terminal = new Set<string>();
      const inProgress = new Set<string>();
      const visited = new Set<string>(["0,0"]);
      const queue: Array<[number, number]> = [[0, 0]];

      while (queue.length > 0) {
        const pair = queue.shift();
        if (!pair) break;
        const [a, b] = pair;
        const key = `${a},${b}`;
        const isEnded =
          Math.max(a, b) >= targetPoints && Math.abs(a - b) >= winBy;
        if (isEnded) {
          terminal.add(key);
          continue;
        }
        inProgress.add(key);
        if (a + 1 <= limit) {
          const nextKey = `${a + 1},${b}`;
          if (!visited.has(nextKey)) {
            visited.add(nextKey);
            queue.push([a + 1, b]);
          }
        }
        if (b + 1 <= limit) {
          const nextKey = `${a},${b + 1}`;
          if (!visited.has(nextKey)) {
            visited.add(nextKey);
            queue.push([a, b + 1]);
          }
        }
      }

      for (let a = 0; a <= limit; a += 1) {
        for (let b = 0; b <= limit; b += 1) {
          const key = `${a},${b}`;
          const set = { playerAScore: a, playerBScore: b };
          const valid = isValidSetScore(set, scoringRule);
          const unreachable = isUnreachableSetScore(set, scoringRule);
          const label = `T=${targetPoints} W=${winBy} score=${a}-${b}`;
          if (terminal.has(key)) {
            assert.equal(valid, true, `terminal valid: ${label}`);
            assert.equal(unreachable, false, `terminal reachable: ${label}`);
          } else if (inProgress.has(key)) {
            assert.equal(valid, false, `in-progress not valid: ${label}`);
            assert.equal(unreachable, false, `in-progress reachable: ${label}`);
          } else {
            assert.equal(valid, false, `unreachable not valid: ${label}`);
            assert.equal(unreachable, true, `unreachable flagged: ${label}`);
          }
        }
      }
    }
  }
});
