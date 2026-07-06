import assert from "node:assert/strict";
import test from "node:test";
import type { MatchWithSets } from "../src/app/r/[roomCode]/room-match-utils.ts";
import {
  matrixAggregateResult,
  setWinnerMemberId,
} from "../src/app/r/[roomCode]/room-matrix-aggregates.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

function match(input: Partial<MatchWithSets> = {}): MatchWithSets {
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

test("matrix aggregates use final sets and live drafts through one path", () => {
  const result = matrixAggregateResult(
    {
      matches: [
        match({
          id: "final",
          sets: [{ playerAScore: 11, playerBScore: 7 }],
          status: "completed",
        }),
        match({
          id: "draft",
          player_a_member_id: "a",
          player_b_member_id: "c",
          status: "in_progress",
        }),
      ],
      members: [{ id: "a" }, { id: "b" }, { id: "c" }],
      scoringRule: scoringRuleForFormat("FT2"),
    },
    {
      draft: {
        activeSetIndex: 0,
        matchId: "draft",
        roomCode: "room",
        sets: [{ playerAScore: 11, playerBScore: 5 }],
      },
    },
  );

  assert.deepEqual(result.setTotals.get("a"), { won: 2, lost: 0 });
  assert.deepEqual(result.pointTotals.get("a"), { won: 22, lost: 12 });
  assert.equal(result.standingsByMemberId.get("a")?.setDiff, 2);
});

test("matrix aggregate set winner follows the larger set score", () => {
  const players = {
    player_a_member_id: "a",
    player_b_member_id: "b",
  };

  assert.equal(
    setWinnerMemberId(players, { playerAScore: 11, playerBScore: 7 }),
    "a",
  );
  assert.equal(
    setWinnerMemberId(players, { playerAScore: 8, playerBScore: 11 }),
    "b",
  );
  assert.equal(
    setWinnerMemberId(players, { playerAScore: 0, playerBScore: 0 }),
    null,
  );
});
