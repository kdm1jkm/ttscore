import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  countSets,
  winnerSideFromSets,
} from "../../../src/domain/match/scoring.ts";
import { validSetWindow } from "../../../src/domain/match/set-window.ts";
import { calculateStandings } from "../../../src/domain/match/standings.ts";

const rule = { bestOfSets: 3, targetPoints: 11, winBy: 2 };
const sets = [
  { winner: "A" as const },
  { winner: "B" as const },
  { winner: "A" as const },
];

describe("domain / match / winner only sets", () => {
  test("winner-only sets preserve set wins and complete the match", () => {
    assert.deepEqual(countSets(sets), { playerASets: 2, playerBSets: 1 });
    assert.equal(winnerSideFromSets(sets, rule), "A");
    assert.equal(validSetWindow(sets, rule).matchComplete, true);
    assert.equal(JSON.stringify(sets).includes("playerAScore"), false);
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
});
