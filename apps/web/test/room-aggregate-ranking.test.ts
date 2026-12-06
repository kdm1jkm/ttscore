import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  type RankedStandingsByMemberId,
  sortMembersForAggregate,
} from "../app/features/room/_matrix/room-aggregate-ranking.ts";

describe("domain / room / room aggregate ranking", () => {
  test("aggregate ranking lookups fall back after known members and standings", () => {
    const members = [{ id: "a" }, { id: "b" }];
    const standingsByMemberId: RankedStandingsByMemberId = new Map([
      [
        "b",
        {
          played: 0,
          losses: 0,
          memberId: "b",
          pointDiff: 0,
          pointsAgainst: 0,
          pointsFor: 0,
          rank: 1,
          setDiff: 0,
          setsAgainst: 0,
          setsFor: 0,
          wins: 0,
        },
      ],
    ]);

    assert.deepEqual(
      sortMembersForAggregate({
        memberIndexById: new Map([
          ["a", 2],
          ["b", 1],
        ]),
        members,
        sortMode: "index",
        standingsByMemberId,
      }).map((member) => member.id),
      ["b", "a"],
    );
    assert.deepEqual(
      sortMembersForAggregate({
        memberIndexById: new Map([
          ["a", 1],
          ["b", 2],
        ]),
        members,
        sortMode: "rank",
        standingsByMemberId,
      }).map((member) => member.id),
      ["b", "a"],
    );
  });
});
