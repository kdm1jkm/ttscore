import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "@ttscore/domain/match/rules";
import type { MatchWithSets } from "../app/features/room/_matches/room-match-utils.ts";
import { matrixViewData } from "../app/features/room/_matrix/room-matrix-view-data.ts";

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

describe("domain / room / room matrix view data", () => {
  test("matrix view data sorts members and keeps pair lookup together", () => {
    const members = [
      { skillLevel: 10, displayName: "B", id: "b" },
      { skillLevel: 10, displayName: "A", id: "a" },
    ];
    const firstMatch = match({
      id: "ab",
      sets: [{ playerAScore: 11, playerBScore: 7 }],
      status: "completed",
    });
    const result = matrixViewData({
      matchDrafts: {},
      memberIndexById: new Map([
        ["b", 2],
        ["a", 1],
      ]),
      members,
      snapshot: {
        matches: [firstMatch],
        members,
        room: {
          code: "room",
          phase: "league",
          scoreMode: "detailed",
          scoringRule: scoringRuleForFormat("FT2"),
        },
      },
      sortMode: "rank",
    });

    assert.deepEqual(
      result.sortedMembers.map((member) => member.id),
      ["a", "b"],
    );
    assert.equal(result.findMatch("b", "a"), firstMatch);
  });
});
