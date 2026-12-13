import assert from "node:assert/strict";
import { test } from "node:test";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import { validSetWindow } from "../../src/match/set-window.ts";
import {
  compact,
  type DetailedSnapshot,
  equals,
  initialServerAt,
  scoreAt,
  serverAt,
  setScore,
  setWinner,
  swapServe,
} from "../../src/match/snapshot.ts";

const rule = scoringRuleForFormat("FT3");
const raw: DetailedSnapshot = {
  serveOffset: false,
  sets: [
    [11, 7],
    [3, 0],
  ],
};

test("equal scores, hidden scores and canonical bytes are distinct contracts", () => {
  const hidden = setScore(raw, 2, [8, 5]);
  assert.equal(equals(raw, hidden), false);
  assert.equal(equals(raw, swapServe(raw)), false);
  assert.equal(equals(raw, swapServe(swapServe(raw))), true);
  assert.deepEqual(scoreAt(raw, 2), [0, 0]);
  assert.deepEqual(
    [0, 1, 2].map((i) => initialServerAt(raw.serveOffset, i)),
    ["A", "B", "A"],
  );
  for (let i = 2; i < 7; i++) {
    const padded = setScore(raw, i, [0, 0]);
    assert.ok(equals(raw, padded) && equals(padded, raw));
    for (const snapshot of [padded, hidden, raw]) {
      const result = compact(snapshot, rule);
      assert.equal(JSON.stringify(result), JSON.stringify(raw));
      assert.deepEqual(compact(result, rule), result);
    }
  }
  assert.deepEqual(compact(setScore(hidden, 1, [11, 0]), rule).sets, [
    [11, 7],
    [11, 0],
    [8, 5],
  ]);
  assert.deepEqual(hidden.sets[1], [3, 0]);
});

test("winner slots retain false and gaps, stop at a win, and have no point totals", () => {
  const first = { sets: [false] };
  const gap = setWinner(first, 2, true);
  assert.deepEqual(gap.sets, [false, null, true]);
  assert.ok(!equals(gap, first));
  assert.ok(equals(first, { sets: [false, null] }));
  assert.ok(!equals({ sets: [] }, { serveOffset: false, sets: [] }));
  assert.deepEqual(compact(gap, rule), first);
  assert.deepEqual(compact(setWinner(gap, 1, true), rule).sets, [
    false,
    true,
    true,
  ]);
  assert.deepEqual(compact({ sets: [false, false, false, true] }, rule).sets, [
    false,
    false,
    false,
  ]);
});

test("a missing side is zero even in drafts, and a blank never adds a progress set", () => {
  const one = [{ playerAScore: 11 }];
  const baseline = validSetWindow(one, rule);
  assert.deepEqual(baseline.completedSets, [
    { playerAScore: 11, playerBScore: 0 },
  ]);
  for (const blank of [
    null,
    undefined,
    {},
    { playerBScore: 0 },
    { playerAScore: 0, playerBScore: 0 },
  ]) {
    assert.deepEqual(
      validSetWindow([...one, blank, { playerAScore: 8 }], rule),
      baseline,
    );
  }
  assert.deepEqual(validSetWindow([{}, { winner: "A" }], rule).validSets, []);
});

test("serve offset controls every set and deuce without changing points", () => {
  const snapshot: DetailedSnapshot = {
    serveOffset: false,
    sets: [
      [11, 7],
      [10, 10],
      [10, 11],
    ],
  };
  assert.equal(serverAt(snapshot, rule, 1), "B");
  assert.equal(serverAt(snapshot, rule, 2), "B");
  for (const index of [0, 1, 2, 3, 4])
    assert.notEqual(
      serverAt(snapshot, rule, index),
      serverAt(swapServe(snapshot), rule, index),
    );
});
