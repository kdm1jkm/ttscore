import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyScoreOperation,
  createScoreState,
  mergeScoreStates,
  normalizeScoreOperation,
  projectScoreSets,
  rawScore,
  type ScoreOperation,
} from "../../../src/domain/room/score-crdt.ts";

const matchId = "019f0000-0000-7000-8000-000000000001";
const otherMatchId = "019f0000-0000-7000-8000-000000000002";
function operation(id: number, delta: number): ScoreOperation {
  return {
    id: `019f0000-0000-7000-8000-${String(id).padStart(12, "0")}`,
    matchId,
    generation: matchId,
    changes: [{ setIndex: 0, player: "A", delta }],
  };
}

describe("domain / room / score CRDT", () => {
  test("independent operation replicas converge under commutative and associative merges", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5 }] },
    ]);
    const a = applyScoreOperation(baseline, operation(11, 1));
    const b = applyScoreOperation(baseline, operation(12, 5));
    const c = applyScoreOperation(baseline, operation(13, -5));
    const left = mergeScoreStates(mergeScoreStates(a, b), c);
    const right = mergeScoreStates(a, mergeScoreStates(c, b));
    assert.deepEqual(mergeScoreStates(a, b), mergeScoreStates(b, a));
    assert.deepEqual(left, right);
    assert.deepEqual(mergeScoreStates(left, left), left);
    assert.deepEqual(projectScoreSets(left, matchId), [{ playerAScore: 6 }]);
  });

  test("repeated delivery applies each ID once without changing the prior state", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5 }] },
    ]);
    const input = operation(11, 1);
    const approved = applyScoreOperation(baseline, input);
    input.changes[0].delta = 20;
    assert.deepEqual(projectScoreSets(baseline, matchId), [
      { playerAScore: 5 },
    ]);
    assert.deepEqual(
      projectScoreSets(
        applyScoreOperation(approved, operation(11, 1)),
        matchId,
      ),
      [{ playerAScore: 6 }],
    );
  });

  test("same ID with changed delta, match, generation or target is rejected", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5 }] },
      { id: otherMatchId, sets: [{ playerAScore: 3 }] },
    ]);
    const input = operation(11, 1);
    const approved = applyScoreOperation(baseline, input);
    for (const changed of [
      operation(11, 2),
      { ...input, matchId: otherMatchId, generation: otherMatchId },
      { ...input, generation: otherMatchId },
      { ...input, changes: [{ setIndex: 0, player: "B" as const, delta: 1 }] },
    ]) {
      assert.throws(
        () => applyScoreOperation(approved, changed),
        /같은 점수 연산 ID/,
      );
    }
    assert.deepEqual(projectScoreSets(approved, matchId), [
      { playerAScore: 6 },
    ]);
  });

  test("batch order is canonical but duplicate targets are invalid", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5, playerBScore: 3 }] },
    ]);
    const batch: ScoreOperation = {
      ...operation(11, 5),
      changes: [
        { setIndex: 0, player: "B", delta: 1 },
        { setIndex: 0, player: "A", delta: 5 },
      ],
    };
    const approved = applyScoreOperation(baseline, batch);
    assert.deepEqual(projectScoreSets(approved, matchId), [
      { playerAScore: 10, playerBScore: 4 },
    ]);
    assert.deepEqual(
      applyScoreOperation(approved, {
        ...batch,
        changes: [...batch.changes].reverse(),
      }),
      approved,
    );
    assert.throws(
      () =>
        normalizeScoreOperation({
          ...batch,
          changes: [batch.changes[0], batch.changes[0]],
        }),
      /올바르지/,
    );
  });

  test("each match, player and set has an independent projection", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5, playerBScore: 3 }] },
      { id: otherMatchId, sets: [{}] },
    ]);
    const changed = applyScoreOperation(baseline, {
      ...operation(11, 1),
      changes: [
        { setIndex: 0, player: "B", delta: 1 },
        { setIndex: 1, player: "A", delta: 2 },
      ],
    });
    assert.deepEqual(projectScoreSets(changed, matchId), [
      { playerAScore: 5, playerBScore: 4 },
      { playerAScore: 2 },
    ]);
    assert.deepEqual(projectScoreSets(changed, otherMatchId), [{}]);
  });

  test("unentered cells stay absent, explicit zero stays entered and serves stay independent", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 0 }] },
    ]);
    assert.deepEqual(
      projectScoreSets(baseline, matchId, [
        { initialServer: "B", playerAScore: 9, playerBScore: 8 },
      ]),
      [{ initialServer: "B", playerAScore: 0 }],
    );
    const changed = applyScoreOperation(baseline, {
      ...operation(11, 0),
      changes: [{ setIndex: 0, player: "B", delta: 0 }],
    });
    assert.deepEqual(projectScoreSets(changed, matchId), [
      { playerAScore: 0, playerBScore: 0 },
    ]);
  });

  test("future starting scores materialize only targeted sets and never fill a legacy partial cell", () => {
    const baseline = createScoreState([
      {
        id: matchId,
        sets: [{ playerAScore: 5 }],
        startingScores: { playerAScore: 0, playerBScore: 0 },
      },
    ]);
    assert.deepEqual(projectScoreSets(baseline, matchId), [
      { playerAScore: 5 },
    ]);
    const nextSet = {
      ...operation(11, 1),
      changes: [{ setIndex: 1, player: "A" as const, delta: 1 }],
    };
    const state = applyScoreOperation(baseline, nextSet);
    assert.deepEqual(projectScoreSets(state, matchId), [
      { playerAScore: 5 },
      { playerAScore: 1, playerBScore: 0 },
    ]);
    assert.equal(rawScore(state, matchId, 1, "A"), 1n);
    assert.deepEqual(
      projectScoreSets(baseline, matchId, [{}, { initialServer: "B" }]),
      [
        { playerAScore: 5 },
        { initialServer: "B", playerAScore: 0, playerBScore: 0 },
      ],
    );
  });

  test("exact totals survive values beyond floating-point precision and clamp only on projection", () => {
    let state = createScoreState([
      { id: matchId, sets: [{ playerAScore: 0 }] },
    ]);
    for (const [index, delta] of [
      Number.MAX_SAFE_INTEGER,
      1,
      Number.MAX_SAFE_INTEGER,
      -Number.MAX_SAFE_INTEGER,
      -Number.MAX_SAFE_INTEGER,
    ].entries()) {
      state = applyScoreOperation(state, operation(11 + index, delta));
    }
    assert.equal(rawScore(state, matchId, 0, "A"), 1n);
    assert.deepEqual(projectScoreSets(state, matchId), [{ playerAScore: 1 }]);
  });

  test("stale generations and malformed operations are rejected before a state change", () => {
    const baseline = createScoreState([{ id: matchId, sets: [{}] }]);
    for (const invalid of [
      { ...operation(11, 1), generation: otherMatchId },
      { ...operation(11, 1), id: "invalid" },
      operation(11, 0.5),
      operation(11, Number.MAX_SAFE_INTEGER + 1),
      {
        ...operation(11, 1),
        changes: [{ setIndex: 7, player: "A" as const, delta: 1 }],
      },
      { ...operation(11, 1), changes: [] },
    ])
      assert.throws(() => applyScoreOperation(baseline, invalid), /올바르지/);
    assert.deepEqual(projectScoreSets(baseline, matchId), [{}]);
  });

  test("replicas cannot merge different immutable baselines for one match", () => {
    const left = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5 }] },
    ]);
    const right = createScoreState([
      { id: matchId, sets: [{ playerAScore: 6 }] },
    ]);
    assert.throws(() => mergeScoreStates(left, right), /기준 상태/);
  });
});
