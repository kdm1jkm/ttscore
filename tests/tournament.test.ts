import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateStandings,
  generateGroups,
  generateKnockoutFirstRound,
  generateRoundRobin,
  pairKnockoutWinners,
  selectGroupQualifiers,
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

test("FT1 validation accepts a single set result", () => {
  const result = validateResult("FT1", [{ playerAScore: 11, playerBScore: 7 }]);

  assert.equal(result.ok, true);
});

test("result validation rejects tied set scores", () => {
  const result = validateResult("FT2", [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 10, playerBScore: 10 },
  ]);

  assert.equal(result.ok, false);
});

test("custom scoring rule enforces target points and win-by margin", () => {
  const invalid = validateResult(
    "FT2",
    [
      { playerAScore: 15, playerBScore: 14 },
      { playerAScore: 15, playerBScore: 8 },
    ],
    { targetPoints: 15, winBy: 2, bestOfSets: 3 },
  );
  const valid = validateResult(
    "FT2",
    [
      { playerAScore: 16, playerBScore: 14 },
      { playerAScore: 15, playerBScore: 8 },
    ],
    { targetPoints: 15, winBy: 2, bestOfSets: 3 },
  );

  assert.equal(invalid.ok, false);
  assert.equal(valid.ok, true);
});

test("result validation rejects impossible scores after a set should be over", () => {
  const result = validateResult("FT1", [
    { playerAScore: 17, playerBScore: 13 },
  ]);

  assert.equal(result.ok, false);
});

test("custom scoring rule rejects matches beyond best-of set limit", () => {
  const result = validateResult(
    "FT2",
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 7, playerBScore: 11 },
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 7 },
    ],
    { targetPoints: 11, winBy: 2, bestOfSets: 3 },
  );

  assert.equal(result.ok, false);
});

test("group assignment distributes players across groups", () => {
  const groups = generateGroups(["a", "b", "c", "d", "e", "f"], 2);

  assert.deepEqual(
    groups.map((group) => group.groupLabel),
    ["A", "B", "B", "A", "A", "B"],
  );
});

test("standings sort by wins, set diff, head-to-head, then point diff", () => {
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

test("standings use head-to-head before point diff", () => {
  const standings = calculateStandings(
    ["a", "b", "c"],
    [
      {
        playerAId: "a",
        playerBId: "b",
        winnerId: "a",
        sets: [{ playerAScore: 11, playerBScore: 9 }],
      },
      {
        playerAId: "b",
        playerBId: "c",
        winnerId: "b",
        sets: [
          { playerAScore: 11, playerBScore: 1 },
          { playerAScore: 11, playerBScore: 1 },
        ],
      },
    ],
  );

  assert.equal(standings[0]?.memberId, "a");
  assert.equal(standings[1]?.memberId, "b");
  assert.equal(standings[0]?.headToHeadWins, 1);
});

test("group qualifiers interleave ranks by group", () => {
  const qualifiers = selectGroupQualifiers(
    [
      {
        groupLabel: "A",
        standings: [
          {
            memberId: "a1",
            played: 1,
            wins: 1,
            losses: 0,
            setDiff: 2,
            pointDiff: 8,
          },
          {
            memberId: "a2",
            played: 1,
            wins: 0,
            losses: 1,
            setDiff: -2,
            pointDiff: -8,
          },
        ],
      },
      {
        groupLabel: "B",
        standings: [
          {
            memberId: "b1",
            played: 1,
            wins: 1,
            losses: 0,
            setDiff: 2,
            pointDiff: 6,
          },
          {
            memberId: "b2",
            played: 1,
            wins: 0,
            losses: 1,
            setDiff: -2,
            pointDiff: -6,
          },
        ],
      },
    ],
    2,
  );

  assert.deepEqual(
    qualifiers.map((qualifier) => qualifier.memberId),
    ["a1", "b1", "a2", "b2"],
  );
});

test("knockout first round pairs high and low seeds", () => {
  const bracket = generateKnockoutFirstRound(["s1", "s2", "s3", "s4"]);

  assert.equal(bracket.bracketSize, 4);
  assert.deepEqual(bracket.pairs, [
    { roundIndex: 1, positionIndex: 1, playerAId: "s1", playerBId: "s4" },
    { roundIndex: 1, positionIndex: 2, playerAId: "s2", playerBId: "s3" },
  ]);
});

test("knockout first round reports byes for non-power-of-two seed counts", () => {
  const bracket = generateKnockoutFirstRound(["s1", "s2", "s3"]);

  assert.equal(bracket.bracketSize, 4);
  assert.deepEqual(bracket.pairs, [
    { roundIndex: 1, positionIndex: 2, playerAId: "s2", playerBId: "s3" },
  ]);
  assert.deepEqual(bracket.byes, [
    { seedIndex: 1, memberId: "s1", advancesToRoundIndex: 2 },
  ]);
});

test("knockout winners pair into the next round", () => {
  const pairs = pairKnockoutWinners(["w1", "w2", "w3", "w4"], 2);

  assert.deepEqual(pairs, [
    { roundIndex: 2, positionIndex: 1, playerAId: "w1", playerBId: "w2" },
    { roundIndex: 2, positionIndex: 2, playerAId: "w3", playerBId: "w4" },
  ]);
});
