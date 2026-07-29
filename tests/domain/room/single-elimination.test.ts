import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceSingleEliminationMatch,
  createSingleEliminationBracket,
  isSingleEliminationComplete,
  nextSingleEliminationSlotCount,
  scheduledSingleEliminationMatches,
  singleEliminationMatchCount,
  singleEliminationWinner,
} from "../../../src/domain/room/schedule.ts";

const ids = ["A", "B", "C", "D", "E"];

test("single elimination uses stable keys and power-of-two slots", () => {
  assert.equal(nextSingleEliminationSlotCount(2), 2);
  assert.equal(nextSingleEliminationSlotCount(5), 8);
  assert.equal(singleEliminationMatchCount(8), 7);

  const first = createSingleEliminationBracket(ids);
  const second = createSingleEliminationBracket(ids);
  assert.deepEqual(
    first.matches.map((match) => match.key),
    second.matches.map((match) => match.key),
  );
  assert.equal(first.slotCount, 8);
  assert.equal(first.matches.length, 7);
});

test("byes resolve without inventing a match and advance the winner", () => {
  const initial = createSingleEliminationBracket(["A", "B", "C"]);
  assert.deepEqual(
    scheduledSingleEliminationMatches(initial).map((match) => match.key),
    ["1:1"],
  );
  assert.equal(
    initial.matches.find((match) => match.key === "1:2")?.winnerId,
    "C",
  );

  const afterFirst = advanceSingleEliminationMatch(initial, "1:1", "A");
  const next = scheduledSingleEliminationMatches(afterFirst);
  assert.deepEqual(
    next.map((match) => match.key),
    ["2:1"],
  );
  assert.deepEqual([next[0]?.playerAId, next[0]?.playerBId], ["A", "C"]);

  const completed = advanceSingleEliminationMatch(afterFirst, "2:1", "C");
  assert.equal(isSingleEliminationComplete(completed), true);
  assert.equal(singleEliminationWinner(completed), "C");
  assert.equal(scheduledSingleEliminationMatches(completed).length, 0);
});

test("multi-round advancement does not change prior completed matches", () => {
  let bracket = createSingleEliminationBracket(["A", "B", "C", "D", "E"]);
  bracket = advanceSingleEliminationMatch(bracket, "1:1", "A");
  bracket = advanceSingleEliminationMatch(bracket, "1:2", "D");
  assert.equal(
    bracket.matches.find((match) => match.key === "1:3")?.winnerId,
    "E",
  );

  assert.deepEqual(
    scheduledSingleEliminationMatches(bracket).map((match) => match.key),
    ["2:1"],
  );
  assert.equal(
    bracket.matches.find((match) => match.key === "1:1")?.winnerId,
    "A",
  );
  assert.equal(
    bracket.matches.find((match) => match.key === "1:2")?.winnerId,
    "D",
  );
  assert.equal(
    bracket.matches.find((match) => match.key === "1:3")?.winnerId,
    "E",
  );
});

test("invalid bracket sizes and participant lists are rejected", () => {
  assert.throws(() => nextSingleEliminationSlotCount(1));
  assert.throws(() => createSingleEliminationBracket(["A", "A"]));
  assert.throws(() => createSingleEliminationBracket(["A", "B"], 3));
  assert.throws(() =>
    createSingleEliminationBracket(
      Array.from({ length: 513 }, (_, index) => String(index)),
    ),
  );
});
