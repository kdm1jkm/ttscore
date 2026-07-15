import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateStandings,
  countSets,
  validSetWindow,
  winnerSideFromSets,
} from "../src/domain/tournament.ts";

const rule = { bestOfSets: 3, targetPoints: 11, winBy: 2 };
const sets = [
  { playerAScore: 0, playerBScore: 0, winner: "A" as const },
  { playerAScore: 0, playerBScore: 0, winner: "B" as const },
  { playerAScore: 0, playerBScore: 0, winner: "A" as const },
];

test("winner-only sets preserve set wins and complete the match", () => {
  assert.deepEqual(countSets(sets), { playerASets: 2, playerBSets: 1 });
  assert.equal(winnerSideFromSets(sets, rule), "A");
  assert.equal(validSetWindow(sets, rule).matchComplete, true);
});

test("winner-only sets affect set diff but not point diff", () => {
  const standings = calculateStandings(
    ["a", "b"],
    [
      {
        playerAId: "a",
        playerBId: "b",
        sets,
        winnerId: "a",
      },
    ],
  );

  assert.deepEqual(
    standings.map(({ memberId, pointDiff, setDiff, wins }) => ({
      memberId,
      pointDiff,
      setDiff,
      wins,
    })),
    [
      { memberId: "a", pointDiff: 0, setDiff: 1, wins: 1 },
      { memberId: "b", pointDiff: 0, setDiff: -1, wins: 0 },
    ],
  );
});
