import assert from "node:assert/strict";
import test from "node:test";
import { sortMatchesForDisplay } from "../src/app/r/[roomCode]/room-match-display.ts";
import type { RoomSnapshot } from "../src/server/rooms.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

type Match = RoomSnapshot["matches"][number];

function match(input: Pick<Match, "id" | "sequence_index" | "status">): Match {
  return {
    ...input,
    draft: null,
    player_a_member_id: "a",
    player_a_name: "A",
    player_b_member_id: "b",
    player_b_name: "B",
    room_id: new Uint8Array(),
    round_index: 0,
    sets: [],
  };
}

test("match display sorting keeps status order before match order", () => {
  const matches = sortMatchesForDisplay({
    matchDrafts: {
      active: {
        activeSetIndex: 0,
        matchId: "active",
        roomCode: "room",
        sets: [{ playerAScore: 4, playerBScore: 2 }],
      },
    },
    matches: [
      match({ id: "done", sequence_index: 1, status: "completed" }),
      match({ id: "scheduled", sequence_index: 2, status: "scheduled" }),
      match({ id: "active", sequence_index: 3, status: "scheduled" }),
    ],
    scoringRule: scoringRuleForFormat("FT2"),
    sortMode: "status",
  });

  assert.deepEqual(
    matches.map((candidate) => candidate.id),
    ["active", "scheduled", "done"],
  );
});
