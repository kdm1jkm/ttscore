import assert from "node:assert/strict";
import test from "node:test";
import { matchServeDisplay } from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-serve-display.ts";

const match = {
  player_a_name: "Alpha",
  player_b_name: "Beta",
};
const scoringRule = {
  bestOfSets: 3,
  targetPoints: 11,
  winBy: 2,
};

test("current server follows score changes and display-side swaps", () => {
  assert.deepEqual(
    matchServeDisplay({
      currentSet: {
        initialServer: "A",
        playerAScore: 0,
        playerBScore: 0,
      },
      match,
      scoringRule,
      swapped: false,
    }),
    { name: "Alpha", player: "A", side: "left" },
  );

  assert.deepEqual(
    matchServeDisplay({
      currentSet: {
        initialServer: "A",
        playerAScore: 2,
        playerBScore: 0,
      },
      match,
      scoringRule,
      swapped: false,
    }),
    { name: "Beta", player: "B", side: "right" },
  );

  assert.deepEqual(
    matchServeDisplay({
      currentSet: {
        initialServer: "A",
        playerAScore: 0,
        playerBScore: 0,
      },
      match,
      scoringRule,
      swapped: true,
    }),
    { name: "Alpha", player: "A", side: "right" },
  );
});

test("current server changes one point at a time after deuce", () => {
  assert.equal(
    matchServeDisplay({
      currentSet: {
        initialServer: "A",
        playerAScore: 10,
        playerBScore: 10,
      },
      match,
      scoringRule,
      swapped: false,
    })?.name,
    "Alpha",
  );
  assert.equal(
    matchServeDisplay({
      currentSet: {
        initialServer: "A",
        playerAScore: 11,
        playerBScore: 10,
      },
      match,
      scoringRule,
      swapped: false,
    })?.name,
    "Beta",
  );
});

test("missing initial server hides the serve indicator", () => {
  assert.equal(
    matchServeDisplay({
      currentSet: { playerAScore: 0, playerBScore: 0 },
      match,
      scoringRule,
      swapped: false,
    }),
    null,
  );
});
