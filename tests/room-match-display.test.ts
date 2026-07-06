import assert from "node:assert/strict";
import test from "node:test";
import { sortMatchesForDisplay } from "../src/app/r/[roomCode]/room-match-display.ts";
import {
  type MatchStatus,
  scoringRuleForFormat,
} from "../src/server/tournament.ts";

type Match = {
  draft: null;
  id: string;
  sequence_index: number;
  sets: [];
  status: MatchStatus;
};

function match(input: Omit<Match, "draft" | "sets">): Match {
  return {
    ...input,
    draft: null,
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
