import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { MatchWithSets } from "../../../src/app/r/[roomCode]/_matches/room-match-utils.ts";
import { matrixViewData } from "../../../src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts";
import { scoringRuleForFormat } from "../../../src/domain/tournament.ts";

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
      { displayName: "B", id: "b" },
      { displayName: "A", id: "a" },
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
      showAggregateColumns: true,
      snapshot: {
        matches: [firstMatch],
        members,
        room: {
          code: "room",
          isCompleted: false,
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
    assert.deepEqual(result.tableSize, {
      comfortWidth: 680,
      minWidth: 188,
      wideMinWidth: 576,
    });
  });
});
