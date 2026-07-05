import assert from "node:assert/strict";
import test from "node:test";
import {
  currentProgressSet,
  currentProgressSetIndex,
} from "../src/lib/match-progress.ts";
import {
  calculateStandings,
  completedSetPrefix,
  generateRoundRobin,
  generateRoundRobinVariants,
  paddedSetSlots,
  validateResult,
  validSetSlots,
  validSetWindow,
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

test("round-robin variants keep every pair once", () => {
  const matches = generateRoundRobin(["a", "b", "c", "d", "e", "f"], 1);
  const pairs = new Set(
    matches.map((match) => [match.playerAId, match.playerBId].sort().join(":")),
  );

  assert.equal(matches.length, 15);
  assert.equal(pairs.size, 15);
  assert.notDeepEqual(
    matches,
    generateRoundRobin(["a", "b", "c", "d", "e", "f"]),
  );
});

test("round-robin order avoids adjacent repeated players when possible", () => {
  const matches = generateRoundRobin(["a", "b", "c", "d", "e", "f"]);

  assert.ok(
    matches.every((match, index) => {
      const previous = matches[index - 1];

      if (!previous) {
        return true;
      }

      return !(
        previous.playerAId === match.playerAId ||
        previous.playerAId === match.playerBId ||
        previous.playerBId === match.playerAId ||
        previous.playerBId === match.playerBId
      );
    }),
  );
});

test("round-robin always keeps the lower member index on the left", () => {
  const memberIds = ["a", "b", "c", "d", "e"];
  const order = new Map(memberIds.map((id, index) => [id, index]));
  const matches = generateRoundRobin(memberIds, 2);

  assert.ok(
    matches.every(
      (match) =>
        (order.get(match.playerAId) ?? Number.MAX_SAFE_INTEGER) <
        (order.get(match.playerBId) ?? Number.MAX_SAFE_INTEGER),
    ),
  );
});

test("round-robin variants hide equivalent normalized schedules", () => {
  const variants = generateRoundRobinVariants(["a", "b"]);

  assert.equal(variants.length, 1);
  assert.deepEqual(
    variants[0]?.matches.map(
      (match) => `${match.playerAId}:${match.playerBId}`,
    ),
    ["a:b"],
  );
});

test("round-robin variants use coprime circle-method steps", () => {
  const variants = generateRoundRobinVariants(["a", "b", "c", "d", "e", "f"]);

  assert.equal(variants.length, 2);
});

test("round-robin variants collapse reverse-equivalent steps", () => {
  const variants = generateRoundRobinVariants([
    "a",
    "b",
    "c",
    "d",
    "e",
    "f",
    "g",
    "h",
  ]);

  assert.equal(variants.length, 3);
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

test("FT4 validation accepts complete best-of-seven results", () => {
  const result = validateResult("FT4", [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 9, playerBScore: 11 },
    { playerAScore: 11, playerBScore: 8 },
    { playerAScore: 11, playerBScore: 9 },
    { playerAScore: 11, playerBScore: 6 },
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

test("completed set prefix ignores sets after the first incomplete set", () => {
  const sets = completedSetPrefix(
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 7, playerBScore: 5 },
      { playerAScore: 11, playerBScore: 4 },
    ],
    { targetPoints: 11, winBy: 2, bestOfSets: 3 },
  );

  assert.deepEqual(sets, [{ playerAScore: 11, playerBScore: 7 }]);
});

test("completed set prefix returns an empty list when the first set is incomplete", () => {
  const sets = completedSetPrefix(
    [
      { playerAScore: 7, playerBScore: 5 },
      { playerAScore: 11, playerBScore: 4 },
    ],
    { targetPoints: 11, winBy: 2, bestOfSets: 3 },
  );

  assert.deepEqual(sets, []);
});

test("valid set window keeps complete sets and one progress set", () => {
  const window = validSetWindow(
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 11, playerBScore: 4 },
    ],
    { targetPoints: 11, winBy: 2, bestOfSets: 3 },
  );

  assert.deepEqual(window.completedSets, [
    { playerAScore: 11, playerBScore: 7 },
  ]);
  assert.deepEqual(window.progressSet, {
    playerAScore: 0,
    playerBScore: 0,
  });
  assert.deepEqual(window.validSets, [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 0, playerBScore: 0 },
  ]);
});

test("valid set window ignores later scores when the first set is empty", () => {
  const window = validSetWindow(
    [
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 11 },
    ],
    { targetPoints: 11, winBy: 2, bestOfSets: 5 },
  );

  assert.equal(window.hasProgress, false);
  assert.deepEqual(window.completedSets, []);
  assert.deepEqual(window.validSets, []);
});

test("valid set window ignores sets after match is complete", () => {
  const window = validSetWindow(
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
      { playerAScore: 0, playerBScore: 11 },
    ],
    { targetPoints: 11, winBy: 2, bestOfSets: 3 },
  );

  assert.deepEqual(window.completedSets, [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 11, playerBScore: 8 },
  ]);
  assert.deepEqual(window.validSets, [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 11, playerBScore: 8 },
  ]);
  assert.equal(window.progressSet, undefined);
});

test("valid set slots ignore invalid tails", () => {
  const ft2 = { targetPoints: 11, winBy: 2, bestOfSets: 3 };
  const ft3 = { targetPoints: 11, winBy: 2, bestOfSets: 5 };
  const zero = { playerAScore: 0, playerBScore: 0 };

  assert.deepEqual(validSetSlots([], ft2), []);
  assert.deepEqual(
    validSetSlots([null, { playerAScore: 11, playerBScore: 0 }], ft2),
    [],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 11 },
      ],
      ft3,
    ),
    [],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: 5, playerBScore: 0 },
        { playerAScore: 11, playerBScore: 0 },
      ],
      ft2,
    ),
    [{ playerAScore: 5, playerBScore: 0 }],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 0, playerBScore: 11 },
      ],
      ft2,
    ),
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
    ],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: -1, playerBScore: Number.NaN },
        { playerAScore: 11, playerBScore: 0 },
      ],
      ft2,
    ),
    [],
  );
  assert.deepEqual(
    validSetWindow(
      [
        { playerAScore: 1, playerBScore: 0 },
        { playerAScore: 2, playerBScore: 0 },
        { playerAScore: 3, playerBScore: 0 },
        { playerAScore: 4, playerBScore: 0 },
      ],
      ft2,
    ).validSets,
    [{ playerAScore: 1, playerBScore: 0 }],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 11 },
      ],
      ft2,
    ),
    [{ playerAScore: 11, playerBScore: 7 }, zero],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 11 },
      ],
      ft2,
    ),
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
    ],
  );
  assert.deepEqual(
    validSetSlots(
      [
        { playerAScore: 0, playerBScore: 11 },
        { playerAScore: 0, playerBScore: 11 },
        { playerAScore: 1, playerBScore: 11 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 11, playerBScore: 0 },
      ],
      ft3,
    ),
    [
      { playerAScore: 0, playerBScore: 11 },
      { playerAScore: 0, playerBScore: 11 },
      { playerAScore: 1, playerBScore: 11 },
    ],
  );
  assert.deepEqual(paddedSetSlots([], ft2), [zero, zero, zero]);
  assert.deepEqual(
    paddedSetSlots(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 0, playerBScore: 11 },
      ],
      ft2,
    ),
    [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
      zero,
    ],
  );
  assert.deepEqual(
    paddedSetSlots(
      [
        { playerAScore: 0, playerBScore: 11 },
        { playerAScore: 0, playerBScore: 11 },
        { playerAScore: 1, playerBScore: 11 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 11, playerBScore: 0 },
      ],
      ft3,
    ),
    [
      { playerAScore: 0, playerBScore: 11 },
      { playerAScore: 0, playerBScore: 11 },
      { playerAScore: 1, playerBScore: 11 },
      zero,
      zero,
    ],
  );
});

test("current progress set is the first set that is not validly complete", () => {
  const scoringRule = { targetPoints: 11, winBy: 2, bestOfSets: 5 };
  const sets = [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 17, playerBScore: 13 },
    { playerAScore: 11, playerBScore: 4 },
  ];

  assert.equal(currentProgressSetIndex(sets, scoringRule), 1);
  assert.deepEqual(currentProgressSet(sets, scoringRule), {
    playerAScore: 17,
    playerBScore: 13,
  });
});

test("current progress set moves to the next empty set after a valid set", () => {
  const scoringRule = { targetPoints: 11, winBy: 2, bestOfSets: 3 };
  const sets = [{ playerAScore: 11, playerBScore: 7 }];

  assert.equal(currentProgressSetIndex(sets, scoringRule), 1);
  assert.equal(currentProgressSet(sets, scoringRule), undefined);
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

test("standings sort by win-loss diff, set diff, head-to-head, then point diff", () => {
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

test("standings sort by win-loss diff before set diff", () => {
  const standings = calculateStandings(
    ["a", "b", "c", "d", "e", "f"],
    [
      {
        playerAId: "a",
        playerBId: "c",
        winnerId: "a",
        sets: [{ playerAScore: 11, playerBScore: 7 }],
      },
      {
        playerAId: "a",
        playerBId: "d",
        winnerId: "a",
        sets: [{ playerAScore: 11, playerBScore: 7 }],
      },
      {
        playerAId: "a",
        playerBId: "e",
        winnerId: "e",
        sets: [{ playerAScore: 7, playerBScore: 11 }],
      },
      {
        playerAId: "a",
        playerBId: "f",
        winnerId: "f",
        sets: [{ playerAScore: 7, playerBScore: 11 }],
      },
      {
        playerAId: "b",
        playerBId: "c",
        winnerId: "b",
        sets: [{ playerAScore: 11, playerBScore: 9 }],
      },
    ],
  );

  assert.ok(
    standings.findIndex((standing) => standing.memberId === "b") <
      standings.findIndex((standing) => standing.memberId === "a"),
  );
});

test("standings use head-to-head before point diff", () => {
  const standings = calculateStandings(
    ["a", "b", "c", "d"],
    [
      {
        playerAId: "a",
        playerBId: "b",
        winnerId: "a",
        sets: [{ playerAScore: 11, playerBScore: 9 }],
      },
      {
        playerAId: "a",
        playerBId: "c",
        winnerId: "c",
        sets: [{ playerAScore: 9, playerBScore: 11 }],
      },
      {
        playerAId: "b",
        playerBId: "d",
        winnerId: "b",
        sets: [{ playerAScore: 11, playerBScore: 1 }],
      },
    ],
  );

  assert.ok(
    standings.findIndex((standing) => standing.memberId === "a") <
      standings.findIndex((standing) => standing.memberId === "b"),
  );
  assert.equal(
    standings.find((standing) => standing.memberId === "a")?.headToHeadWins,
    1,
  );
});

test("standings include valid partial sets before a match winner exists", () => {
  const standings = calculateStandings(
    ["a", "b"],
    [
      {
        playerAId: "a",
        playerBId: "b",
        winnerId: null,
        sets: [{ playerAScore: 11, playerBScore: 7 }],
      },
    ],
  );

  assert.equal(standings[0]?.memberId, "a");
  assert.equal(standings[0]?.wins, 0);
  assert.equal(standings[0]?.played, 0);
  assert.equal(standings[0]?.setDiff, 1);
  assert.equal(standings[0]?.pointDiff, 4);
  assert.equal(standings[1]?.setDiff, -1);
  assert.equal(standings[1]?.pointDiff, -4);
});

test("standings leave fully tied players tied without member id ordering", () => {
  const standings = calculateStandings(["b", "a"], []);

  assert.deepEqual(
    standings.map((standing) => standing.memberId),
    ["b", "a"],
  );
});
