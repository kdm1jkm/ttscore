import assert from "node:assert/strict";
import test from "node:test";
import {
  memberSortIndex,
  memberStandingRank,
  type RankedStandingsByMemberId,
} from "../src/app/r/[roomCode]/room-aggregate-ranking.ts";

test("aggregate ranking lookups fall back after known members and standings", () => {
  const member = { id: "a" };
  const standingsByMemberId: RankedStandingsByMemberId = new Map([
    [
      "a",
      {
        losses: 0,
        memberId: "a",
        pointDiff: 0,
        pointsAgainst: 0,
        pointsFor: 0,
        rank: 2,
        setDiff: 0,
        setsAgainst: 0,
        setsFor: 0,
        wins: 0,
      },
    ],
  ]);

  assert.equal(memberSortIndex(member, new Map([["a", 3]])), 3);
  assert.equal(memberStandingRank(member, standingsByMemberId), 2);
  assert.equal(
    memberSortIndex({ id: "missing" }, new Map()),
    Number.MAX_SAFE_INTEGER,
  );
  assert.equal(
    memberStandingRank({ id: "missing" }, standingsByMemberId),
    Number.MAX_SAFE_INTEGER,
  );
});
