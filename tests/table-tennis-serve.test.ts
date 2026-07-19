import assert from "node:assert/strict";
import test from "node:test";
import {
  currentServer,
  oppositeServeSide,
  type ServeSide,
} from "../src/domain/table-tennis-serve.ts";

test("current server changes every two points before deuce", () => {
  const cases: Array<{
    expected: ServeSide;
    playerAScore: number;
    playerBScore: number;
  }> = [
    { expected: "A", playerAScore: 0, playerBScore: 0 },
    { expected: "A", playerAScore: 1, playerBScore: 0 },
    { expected: "B", playerAScore: 1, playerBScore: 1 },
    { expected: "B", playerAScore: 2, playerBScore: 1 },
    { expected: "A", playerAScore: 2, playerBScore: 2 },
    { expected: "B", playerAScore: 9, playerBScore: 9 },
    { expected: "B", playerAScore: 10, playerBScore: 9 },
  ];

  for (const { expected, playerAScore, playerBScore } of cases) {
    assert.equal(
      currentServer({
        initialServer: "A",
        playerAScore,
        playerBScore,
        targetPoints: 11,
      }),
      expected,
      `${playerAScore}:${playerBScore}`,
    );
  }
});

test("current server changes every point from deuce", () => {
  const cases: Array<[number, number, ServeSide]> = [
    [10, 10, "A"],
    [11, 10, "B"],
    [11, 11, "A"],
    [12, 11, "B"],
    [12, 12, "A"],
  ];

  for (const [playerAScore, playerBScore, expected] of cases) {
    assert.equal(
      currentServer({
        initialServer: "A",
        playerAScore,
        playerBScore,
        targetPoints: 11,
      }),
      expected,
      `${playerAScore}:${playerBScore}`,
    );
  }
});

test("current server honors the initial side and custom target points", () => {
  assert.equal(
    currentServer({
      initialServer: "B",
      playerAScore: 0,
      playerBScore: 0,
      targetPoints: 5,
    }),
    "B",
  );
  assert.equal(
    currentServer({
      initialServer: "B",
      playerAScore: 4,
      playerBScore: 4,
      targetPoints: 5,
    }),
    "B",
  );
  assert.equal(
    currentServer({
      initialServer: "B",
      playerAScore: 5,
      playerBScore: 4,
      targetPoints: 5,
    }),
    "A",
  );
});

test("serve helpers are deterministic and do not mutate their input", () => {
  const input = Object.freeze({
    initialServer: "A" as const,
    playerAScore: 11,
    playerBScore: 10,
    targetPoints: 11,
  });

  assert.equal(currentServer(input), "B");
  assert.equal(currentServer(input), "B");
  assert.deepEqual(input, {
    initialServer: "A",
    playerAScore: 11,
    playerBScore: 10,
    targetPoints: 11,
  });
  assert.equal(oppositeServeSide("A"), "B");
  assert.equal(oppositeServeSide("B"), "A");
});
