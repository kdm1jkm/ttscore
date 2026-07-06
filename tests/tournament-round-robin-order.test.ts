import assert from "node:assert/strict";
import test from "node:test";
import { scheduleStepCost } from "../src/server/tournament-round-robin-order.ts";

test("round-robin schedule step cost penalizes immediate repeated players", () => {
  assert.equal(
    scheduleStepCost({
      idealGap: 2,
      lastPlayedAt: new Map(),
      match: {
        playerAId: "a",
        playerBId: "c",
        roundIndex: 0,
        sequenceIndex: 2,
      },
      previousMatch: {
        playerAId: "a",
        playerBId: "b",
        roundIndex: 0,
        sequenceIndex: 1,
      },
      sequenceIndex: 2,
    }),
    100_000,
  );
});

test("round-robin schedule step cost favors the ideal rest gap", () => {
  const match = {
    playerAId: "a",
    playerBId: "b",
    roundIndex: 0,
    sequenceIndex: 4,
  };

  assert.equal(
    scheduleStepCost({
      idealGap: 3,
      lastPlayedAt: new Map([
        ["a", 1],
        ["b", 1],
      ]),
      match,
      sequenceIndex: 4,
    }),
    0,
  );
  assert.equal(
    scheduleStepCost({
      idealGap: 3,
      lastPlayedAt: new Map([
        ["a", 3],
        ["b", 3],
      ]),
      match,
      sequenceIndex: 4,
    }),
    4008,
  );
});
