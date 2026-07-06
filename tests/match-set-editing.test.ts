import assert from "node:assert/strict";
import test from "node:test";
import { updateSetScore } from "../src/app/r/[roomCode]/match-set-editing.ts";

test("match set editing updates one side of one set and clamps the score", () => {
  const sets = [
    { playerAScore: 10, playerBScore: 8 },
    { playerAScore: 2, playerBScore: 3 },
  ];

  assert.deepEqual(
    updateSetScore(sets, {
      nextValue: (current) => current + 120,
      player: "B",
      setIndex: 1,
    }),
    [
      { playerAScore: 10, playerBScore: 8 },
      { playerAScore: 2, playerBScore: 99 },
    ],
  );
});
