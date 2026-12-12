import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { MatchFormat } from "../../src/match/format.ts";
import { validateResult } from "../../src/match/result-validation.ts";
import {
  scoringRuleForFormat,
  winsRequiredForRule,
} from "../../src/match/rules.ts";
import {
  isValidSetScore,
  winnerSideFromSets,
  winningSetSide,
} from "../../src/match/scoring.ts";
import {
  completedSetPrefix,
  paddedSetSlots,
  validSetSlots,
  validSetWindow,
} from "../../src/match/set-window.ts";
import { calculateStandings } from "../../src/match/standings.ts";
import { nextFinalMatchStatus } from "../../src/match/types.ts";
import {
  generatedMatchOrderText,
  generateRoundRobin,
  generateRoundRobinVariants,
  roundRobinVariantCount,
} from "../../src/room/schedule/round-robin.ts";

describe("domain / tournament / tournament", () => {
  test("round-robin creates each pair once for even player counts", () => {
    const matches = generateRoundRobin(["a", "b", "c", "d"]);
    const pairs = new Set(
      matches.map((match) =>
        [match.playerAId, match.playerBId].sort().join(":"),
      ),
    );

    assert.equal(matches.length, 6);
    assert.equal(pairs.size, 6);
  });

  test("round-robin match order text uses the shared pair format", () => {
    assert.equal(
      generatedMatchOrderText(generateRoundRobin(["1", "2", "3"]), " | "),
      "1:2 | 1:3 | 2:3",
    );
  });

  test("match format presets share best-of and required win counts", () => {
    const formats: MatchFormat[] = ["FT1", "FT2", "FT3", "FT4"];

    assert.deepEqual(
      formats.map((format) => ({
        bestOfSets: scoringRuleForFormat(format).bestOfSets,
        wins: winsRequiredForRule(scoringRuleForFormat(format)),
      })),
      [
        { bestOfSets: 1, wins: 1 },
        { bestOfSets: 3, wins: 2 },
        { bestOfSets: 5, wins: 3 },
        { bestOfSets: 7, wins: 4 },
      ],
    );
  });

  test("match format derives set count while point rules remain atomic", () => {
    assert.deepEqual(
      scoringRuleForFormat("FT3", { targetPoints: 15, winBy: 3 }),
      { bestOfSets: 5, targetPoints: 15, winBy: 3 },
    );
  });

  test("next final match status marks corrections only after final statuses", () => {
    assert.equal(nextFinalMatchStatus("scheduled"), "completed");
    assert.equal(nextFinalMatchStatus("in_progress"), "completed");
    assert.equal(nextFinalMatchStatus("completed"), "corrected");
    assert.equal(nextFinalMatchStatus("corrected"), "corrected");
  });

  test("winner side follows the scoring rule set target", () => {
    const rule = scoringRuleForFormat("FT2");

    assert.equal(
      winnerSideFromSets(
        [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 8, playerBScore: 11 },
        ],
        rule,
      ),
      null,
    );
    assert.equal(
      winnerSideFromSets(
        [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
        ],
        rule,
      ),
      "A",
    );
  });

  test("winning set side follows the larger set score", () => {
    assert.equal(winningSetSide({ playerAScore: 11, playerBScore: 7 }), "A");
    assert.equal(winningSetSide({ playerAScore: 9, playerBScore: 11 }), "B");
    assert.equal(winningSetSide({ playerAScore: 10, playerBScore: 10 }), null);
  });

  test("round-robin skips byes for odd player counts", () => {
    const matches = generateRoundRobin(["a", "b", "c"]);

    assert.equal(matches.length, 3);
    assert.ok(matches.every((match) => !match.playerAId.includes("bye")));
  });

  test("round-robin variants keep every pair once", () => {
    const matches = generateRoundRobin(["a", "b", "c", "d", "e", "f"], 1);
    const pairs = new Set(
      matches.map((match) =>
        [match.playerAId, match.playerBId].sort().join(":"),
      ),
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

  test("round-robin starts with the first member for small heuristic schedules", () => {
    for (const memberIds of [
      ["z", "a", "b"],
      ["z", "a", "b", "c"],
      ["z", "a", "b", "c", "d"],
      ["z", "a", "b", "c", "d", "e"],
    ]) {
      const [firstMember] = memberIds;
      const [firstMatch] = generateRoundRobin(memberIds);

      assert.equal(firstMatch?.playerAId, firstMember);
    }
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

  test("round-robin variants expose additional schedules starting at five members", () => {
    const variantCounts = Array.from(
      { length: 7 },
      (_, memberCount) =>
        generateRoundRobinVariants(
          Array.from({ length: memberCount }, (_, index) => String(index)),
        ).length,
    );

    assert.deepEqual(variantCounts, [1, 1, 1, 1, 1, 2, 2]);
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

  test("roundRobinVariantCount matches generateRoundRobinVariants length and scales to 64 members", () => {
    for (let count = 0; count <= 20; count += 1) {
      const members = Array.from({ length: count }, (_, index) => `p${index}`);
      assert.equal(
        roundRobinVariantCount(count),
        generateRoundRobinVariants(members).length,
        `memberCount=${count}`,
      );
    }

    const members64 = Array.from({ length: 64 }, (_, index) => `p${index}`);
    const matches = generateRoundRobin(members64, 0);
    assert.equal(matches.length, (64 * 63) / 2);
    const pairs = new Set(
      matches.map((match) =>
        [match.playerAId, match.playerBId].sort().join(":"),
      ),
    );
    assert.equal(pairs.size, (64 * 63) / 2);
    for (let i = 1; i < matches.length; i += 1) {
      const prev = matches[i - 1];
      const curr = matches[i];
      assert.notEqual(curr.playerAId, prev.playerAId);
      assert.notEqual(curr.playerAId, prev.playerBId);
      assert.notEqual(curr.playerBId, prev.playerAId);
      assert.notEqual(curr.playerBId, prev.playerBId);
    }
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
    const result = validateResult("FT1", [
      { playerAScore: 11, playerBScore: 7 },
    ]);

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

  test("set win checks separate normal target wins from deuce wins", () => {
    const rule = { bestOfSets: 3, targetPoints: 11, winBy: 2 };

    assert.equal(
      isValidSetScore({ playerAScore: 11, playerBScore: 7 }, rule),
      true,
    );
    assert.equal(
      isValidSetScore({ playerAScore: 11, playerBScore: 10 }, rule),
      false,
    );
    assert.equal(
      isValidSetScore({ playerAScore: 12, playerBScore: 10 }, rule),
      true,
    );
    assert.equal(
      isValidSetScore({ playerAScore: 12, playerBScore: 11 }, rule),
      false,
    );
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

  test("valid set slots keep only the greedy prefix and one progress set", () => {
    const ft2 = { targetPoints: 11, winBy: 2, bestOfSets: 3 };
    const ft3 = { targetPoints: 11, winBy: 2, bestOfSets: 5 };
    const zero = { playerAScore: 0, playerBScore: 0 };

    assert.deepEqual(validSetSlots([], ft2), []);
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
    assert.equal(
      validSetWindow([{ playerAScore: 11, playerBScore: 7 }], ft2)
        .progressSetIndex,
      1,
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

  test("valid set slots normalize finite non-negative integer scores", () => {
    const ft2 = { targetPoints: 11, winBy: 2, bestOfSets: 3 };

    assert.deepEqual(
      validSetSlots(
        [
          {
            playerAScore: "7.9" as never,
            playerBScore: Number.POSITIVE_INFINITY,
          },
        ],
        ft2,
      ),
      [{ playerAScore: 7, playerBScore: 0 }],
    );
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

  test("standings sort by wins, fewer losses, set diff, head-to-head, then point diff", () => {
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

  test("standings sort by wins descending before losses", () => {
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
      standings.findIndex((standing) => standing.memberId === "a") <
        standings.findIndex((standing) => standing.memberId === "b"),
    );
  });

  test("standings sort win-loss record by wins first, then fewer losses", () => {
    const standings = calculateStandings(
      ["a", "b", "c", "d", "e", "f", "g", "h"],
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
          winnerId: "a",
          sets: [{ playerAScore: 11, playerBScore: 7 }],
        },
        {
          playerAId: "a",
          playerBId: "f",
          winnerId: "f",
          sets: [{ playerAScore: 7, playerBScore: 11 }],
        },
        {
          playerAId: "a",
          playerBId: "g",
          winnerId: "g",
          sets: [{ playerAScore: 7, playerBScore: 11 }],
        },
        {
          playerAId: "a",
          playerBId: "h",
          winnerId: "h",
          sets: [{ playerAScore: 7, playerBScore: 11 }],
        },
        {
          playerAId: "b",
          playerBId: "c",
          winnerId: "b",
          sets: [{ playerAScore: 11, playerBScore: 0 }],
        },
        {
          playerAId: "b",
          playerBId: "d",
          winnerId: "b",
          sets: [{ playerAScore: 11, playerBScore: 0 }],
        },
      ],
    );

    assert.deepEqual(
      standings.slice(0, 2).map(({ losses, memberId, wins }) => ({
        losses,
        memberId,
        wins,
      })),
      [
        { losses: 3, memberId: "a", wins: 3 },
        { losses: 0, memberId: "b", wins: 2 },
      ],
    );
  });

  test("standings compare losses before set and point tie-breakers", () => {
    const standings = calculateStandings(
      ["a", "b", "c", "d", "e"],
      [
        {
          playerAId: "a",
          playerBId: "c",
          winnerId: "a",
          sets: [{ playerAScore: 11, playerBScore: 0 }],
        },
        {
          playerAId: "a",
          playerBId: "d",
          winnerId: "d",
          sets: [{ playerAScore: 0, playerBScore: 11 }],
        },
        {
          playerAId: "b",
          playerBId: "e",
          winnerId: "b",
          sets: [{ playerAScore: 11, playerBScore: 10 }],
        },
      ],
    );

    const playerA = standings.find((standing) => standing.memberId === "a");
    const playerB = standings.find((standing) => standing.memberId === "b");

    assert.deepEqual(
      {
        playerA: {
          losses: playerA?.losses,
          setDiff: playerA?.setDiff,
          wins: playerA?.wins,
        },
        playerB: {
          losses: playerB?.losses,
          setDiff: playerB?.setDiff,
          wins: playerB?.wins,
        },
      },
      {
        playerA: { losses: 1, setDiff: 0, wins: 1 },
        playerB: { losses: 0, setDiff: 1, wins: 1 },
      },
    );
    assert.ok(
      standings.findIndex((standing) => standing.memberId === "b") <
        standings.findIndex((standing) => standing.memberId === "a"),
    );
  });

  test("standings sort by wins before treating losses as a reverse column", () => {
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
          winnerId: "d",
          sets: [{ playerAScore: 7, playerBScore: 11 }],
        },
        {
          playerAId: "b",
          playerBId: "e",
          winnerId: "b",
          sets: [{ playerAScore: 11, playerBScore: 0 }],
        },
        {
          playerAId: "b",
          playerBId: "f",
          winnerId: "b",
          sets: [{ playerAScore: 11, playerBScore: 0 }],
        },
        {
          playerAId: "b",
          playerBId: "c",
          winnerId: "c",
          sets: [{ playerAScore: 0, playerBScore: 11 }],
        },
        {
          playerAId: "b",
          playerBId: "d",
          winnerId: "d",
          sets: [{ playerAScore: 0, playerBScore: 11 }],
        },
      ],
    );

    const playerB = standings.find((standing) => standing.memberId === "b");
    const playerA = standings.find((standing) => standing.memberId === "a");

    assert.equal(playerB?.wins, 2);
    assert.equal(playerB?.losses, 2);
    assert.equal(playerA?.wins, 1);
    assert.equal(playerA?.losses, 1);
    assert.ok(
      standings.findIndex((standing) => standing.memberId === "b") <
        standings.findIndex((standing) => standing.memberId === "a"),
    );
  });

  test("standings sort by fewer losses before the remaining tie-breakers", () => {
    const standings = calculateStandings(
      ["a", "b", "c", "d", "e", "f"],
      [
        {
          playerAId: "a",
          playerBId: "c",
          winnerId: "a",
          sets: [{ playerAScore: 11, playerBScore: 9 }],
        },
        {
          playerAId: "a",
          playerBId: "d",
          winnerId: "d",
          sets: [{ playerAScore: 0, playerBScore: 11 }],
        },
        {
          playerAId: "b",
          playerBId: "e",
          winnerId: "b",
          sets: [{ playerAScore: 11, playerBScore: 0 }],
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
});
