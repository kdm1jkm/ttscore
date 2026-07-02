import assert from "node:assert/strict";
import test from "node:test";
import {
  assignTables,
  calculateStandings,
  generateRoundRobin,
  validateResult,
} from "../src/server/tournament.ts";

test("round-robin creates each pair once for even player counts", () => {
  const matches = generateRoundRobin(["a", "b", "c", "d"]);
  const pairs = new Set(
    matches.map((match) => [match.playerAId, match.playerBId].sort().join(":")),
  );

  assert.equal(matches.length, 6);
  assert.equal(pairs.size, 6);
});

test("round-robin skips byes for odd player counts", () => {
  const matches = generateRoundRobin(["a", "b", "c"]);

  assert.equal(matches.length, 3);
  assert.ok(matches.every((match) => !match.playerAId.includes("bye")));
});

test("FT2 validation accepts complete best-of-three results", () => {
  const result = validateResult("FT2", [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 9, playerBScore: 11 },
    { playerAScore: 11, playerBScore: 8 },
  ]);

  assert.equal(result.ok, true);
});

test("result validation rejects tied set scores", () => {
  const result = validateResult("FT2", [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 10, playerBScore: 10 },
  ]);

  assert.equal(result.ok, false);
});

test("standings sort by wins, set diff, then point diff", () => {
  const standings = calculateStandings(
    ["a", "b", "c"],
    [
      {
        playerAId: "a",
        playerBId: "b",
        winnerId: "a",
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
        ],
      },
      {
        playerAId: "b",
        playerBId: "c",
        winnerId: "b",
        sets: [
          { playerAScore: 11, playerBScore: 9 },
          { playerAScore: 11, playerBScore: 9 },
        ],
      },
    ],
  );

  assert.equal(standings[0]?.memberId, "a");
  assert.equal(standings[1]?.memberId, "b");
});

test("table assignment uses only free tables for scheduled matches", () => {
  const assignments = assignTables(
    [
      { status: "in_progress" as const, tableNumber: "1" },
      { status: "scheduled" as const, tableNumber: null },
      { status: "scheduled" as const, tableNumber: null },
    ],
    ["1", "2"],
  );

  assert.equal(assignments.length, 1);
  assert.equal(assignments[0]?.tableNumber, "2");
});
