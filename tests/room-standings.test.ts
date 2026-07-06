import assert from "node:assert/strict";
import test from "node:test";
import { standingInputsFromMatches } from "../src/server/room-standings.ts";
import type { MatchStatus, SetScore } from "../src/server/tournament.ts";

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
