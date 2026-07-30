import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { MatchStatus, SetScore } from "../../../src/domain/match/types.ts";
import {
  standingInputsFromMatches,
  winnerMemberIdForSide,
} from "../../../src/domain/room/standings.ts";

type Match = {
  player_a_member_id: string;
  player_b_member_id: string;
  sets: SetScore[];
  status: MatchStatus;
};

function match(input: Partial<Match> = {}): Match {
  return {
    player_a_member_id: "a",
    player_b_member_id: "b",
    sets: [{ playerAScore: 11, playerBScore: 7 }],
    status: "completed",
    ...input,
  };
}

describe("domain / room / room standings", () => {
  test("standing inputs use only final match statuses", () => {
    assert.deepEqual(
      standingInputsFromMatches([
        match({ status: "scheduled" }),
        match({ status: "in_progress" }),
        match({ status: "completed" }),
        match({
          player_a_member_id: "c",
          player_b_member_id: "d",
          sets: [{ playerAScore: 8, playerBScore: 11 }],
          status: "corrected",
        }),
      ]),
      [
        {
          playerAId: "a",
          playerBId: "b",
          sets: [{ playerAScore: 11, playerBScore: 7 }],
          winnerId: "a",
        },
        {
          playerAId: "c",
          playerBId: "d",
          sets: [{ playerAScore: 8, playerBScore: 11 }],
          winnerId: "d",
        },
      ],
    );
  });

  test("standing input from match uses the set winner as match winner", () => {
    assert.deepEqual(
      standingInputsFromMatches([
        {
          player_a_member_id: "a",
          player_b_member_id: "b",
          sets: [
            { playerAScore: 11, playerBScore: 7 },
            { playerAScore: 8, playerBScore: 11 },
            { playerAScore: 11, playerBScore: 9 },
          ],
          status: "completed",
        },
      ]),
      [
        {
          playerAId: "a",
          playerBId: "b",
          sets: [
            { playerAScore: 11, playerBScore: 7 },
            { playerAScore: 8, playerBScore: 11 },
            { playerAScore: 11, playerBScore: 9 },
          ],
          winnerId: "a",
        },
      ],
    );
  });

  test("winner member id follows the match player side", () => {
    const players = { player_a_member_id: "left", player_b_member_id: "right" };

    assert.equal(winnerMemberIdForSide(players, "A"), "left");
    assert.equal(winnerMemberIdForSide(players, "B"), "right");
    assert.equal(winnerMemberIdForSide(players, null), null);
  });
});
