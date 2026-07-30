import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { matrixCellDisplay } from "../../../src/app/r/[roomCode]/_matrix/room-matrix-cell-display.ts";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";
import type { MatchStatus, SetScore } from "../../../src/domain/match/types.ts";

type Match = {
  draft: null;
  id: string;
  player_a_member_id: string;
  player_b_member_id: string;
  sets: SetScore[];
  status: MatchStatus;
};

function match(input: Partial<Match> = {}): Match {
  return {
    draft: null,
    id: "match",
    player_a_member_id: "a",
    player_b_member_id: "b",
    sets: [],
    status: "scheduled",
    ...input,
  };
}

describe("domain / room / room matrix cell display", () => {
  test("matrix cell score text follows effective set visibility", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(
      matrixCellDisplay({
        match: match(),
        matchDrafts: {},
        rowMemberId: "a",
        scoringRule,
      }).scoreText,
      "-",
    );
    const progressDisplay = matrixCellDisplay({
      match: match(),
      matchDrafts: {
        match: {
          activeSetIndex: 0,
          matchId: "match",
          roomCode: "room",
          sets: [{ playerAScore: 4, playerBScore: 2 }],
        },
      },
      rowMemberId: "a",
      scoringRule,
    });

    assert.equal(progressDisplay.scoreText, "0:0");
    assert.equal(progressDisplay.activeSetText, "4-2");
    assert.equal(progressDisplay.accessibilityLabel, "진행 중, 세트 0:0");
    assert.equal(
      matrixCellDisplay({
        match: match({
          sets: [{ playerAScore: 11, playerBScore: 7 }],
          status: "completed",
        }),
        matchDrafts: {},
        rowMemberId: "a",
        scoringRule,
      }).scoreText,
      "1:0",
    );
  });

  test("matrix cell accessibility labels include winner-only set results", () => {
    const display = matrixCellDisplay({
      match: match({
        sets: [{ winner: "A" }, { winner: "A" }],
        status: "completed",
      }),
      matchDrafts: {},
      rowMemberId: "a",
      scoringRule: scoringRuleForFormat("FT2"),
    });

    assert.equal(display.scoreText, "2:0");
    assert.equal(display.accessibilityLabel, "승리, 세트 2:0");
  });

  test("matrix cell score is visible for completed sets or live drafts", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(
      matrixCellDisplay({
        match: match(),
        matchDrafts: {},
        rowMemberId: "a",
        scoringRule,
      }).scoreText,
      "-",
    );
    assert.equal(
      matrixCellDisplay({
        match: match({
          sets: [{ playerAScore: 11, playerBScore: 7 }],
          status: "completed",
        }),
        matchDrafts: {},
        rowMemberId: "a",
        scoringRule,
      }).scoreText,
      "1:0",
    );
    assert.equal(
      matrixCellDisplay({
        match: match(),
        matchDrafts: {
          match: {
            activeSetIndex: 0,
            matchId: "match",
            roomCode: "room",
            sets: [{ playerAScore: 1, playerBScore: 0 }],
          },
        },
        rowMemberId: "a",
        scoringRule,
      }).scoreText,
      "0:0",
    );
  });
});
