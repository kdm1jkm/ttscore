import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  scoreboardPointScore,
  setWinsForDisplay,
} from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";

const scoringRule = scoringRuleForFormat("FT2");

describe("domain / match / match read only model", () => {
  test("scoreboard points preserve partial detailed scores", () => {
    assert.deepEqual(
      scoreboardPointScore({ playerAScore: 2, playerBScore: 1 }, false),
      { left: 2, right: 1 },
    );
    assert.deepEqual(scoreboardPointScore({ playerAScore: 2 }, false), {
      left: 2,
      right: 0,
    });
    assert.deepEqual(
      scoreboardPointScore({ playerAScore: 2, playerBScore: 1 }, true),
      { left: 1, right: 2 },
    );
  });

  test("active points stay distinct from set win fallback", () => {
    const activeSet = { playerAScore: 1, playerBScore: 0 };

    assert.deepEqual(scoreboardPointScore(activeSet, false), {
      left: 1,
      right: 0,
    });
    assert.deepEqual(scoreboardPointScore(activeSet, true), {
      left: 0,
      right: 1,
    });
    assert.deepEqual(setWinsForDisplay([activeSet], scoringRule, false), {
      left: 0,
      right: 0,
    });
  });

  test("set wins ignore an in-progress detailed set", () => {
    assert.deepEqual(
      setWinsForDisplay(
        [{ playerAScore: 2, playerBScore: 1 }],
        scoringRule,
        false,
      ),
      { left: 0, right: 0 },
    );
    assert.deepEqual(
      setWinsForDisplay(
        [{ playerAScore: 11, playerBScore: 7 }, { playerAScore: 2 }],
        scoringRule,
        false,
      ),
      { left: 1, right: 0 },
    );
  });
});
