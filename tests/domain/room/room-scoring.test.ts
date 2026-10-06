import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";
import {
  applyScoreOperation,
  createScoreState,
  localScoreDelta,
  projectScoreSets,
  rawScore,
  type ScoreOperation,
} from "../../../src/domain/room/score-crdt.ts";
import {
  activeDraftSetIndex,
  draftSetsOrFallback,
  parseDraftSetsJson,
  sanitizeDraftSets,
} from "../../../src/domain/room/scoring.ts";

describe("domain / room / room scoring", () => {
  test("draft set sanitizing tolerates malformed server action payloads", () => {
    assert.deepEqual(
      sanitizeDraftSets(
        [null, "bad", { playerAScore: 200, playerBScore: -5 }],
        scoringRuleForFormat("FT2"),
      ),
      [{}, {}, { playerAScore: 99, playerBScore: 0 }],
    );
  });

  test("draft set sanitizing preserves only valid initial servers", () => {
    assert.deepEqual(
      sanitizeDraftSets(
        [
          { initialServer: "B", playerAScore: 1, playerBScore: 2 },
          { initialServer: "invalid", playerAScore: 3 },
        ],
        scoringRuleForFormat("FT2"),
      ),
      [
        { initialServer: "B", playerAScore: 1, playerBScore: 2 },
        { playerAScore: 3 },
      ],
    );
  });

  test("draft set JSON parsing rejects malformed or empty drafts", () => {
    assert.deepEqual(
      parseDraftSetsJson('[{"playerAScore":1,"playerBScore":2}]'),
      [{ playerAScore: 1, playerBScore: 2 }],
    );
    assert.deepEqual(parseDraftSetsJson('[{"playerAScore":0},{}]'), [
      { playerAScore: 0 },
      {},
    ]);
    assert.equal(parseDraftSetsJson("[]"), null);
    assert.equal(parseDraftSetsJson("bad"), null);
  });

  test("draft sets prefer valid draft JSON before stored fallback sets", () => {
    const fallback = [{ playerAScore: 11, playerBScore: 7 }];

    assert.deepEqual(
      draftSetsOrFallback('[{"playerAScore":3,"playerBScore":4}]', fallback),
      [{ playerAScore: 3, playerBScore: 4 }],
    );
    assert.deepEqual(draftSetsOrFallback("bad", fallback), fallback);
    assert.deepEqual(draftSetsOrFallback(null, fallback), fallback);
  });

  const matchId = "019f0000-0000-7000-8000-000000000001";
  function operation(id: number, delta: number): ScoreOperation {
    return {
      id: `019f0000-0000-7000-8000-${String(id).padStart(12, "0")}`,
      matchId,
      generation: matchId,
      changes: [{ setIndex: 0, player: "A", delta }],
    };
  }

  test("concurrent steps, correction and clear keep independently captured deltas", () => {
    for (const [delta, expected] of [
      [1, 7],
      [localScoreDelta(5, 10), 11],
      [localScoreDelta(5, null), 1],
    ]) {
      const baseline = createScoreState([
        { id: matchId, sets: [{ playerAScore: 5 }] },
      ]);
      for (const order of [
        [operation(11, delta), operation(12, 1)],
        [operation(12, 1), operation(11, delta)],
      ]) {
        const state = order.reduce(applyScoreOperation, baseline);
        assert.deepEqual(projectScoreSets(state, matchId), [
          { playerAScore: expected },
        ]);
      }
    }
  });

  test("a correction after an optimistic step uses the current local projection", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5 }] },
    ]);
    const pending = applyScoreOperation(baseline, operation(11, 1));
    const local = projectScoreSets(pending, matchId)[0].playerAScore;
    const correction = operation(12, localScoreDelta(local, 10));
    assert.equal(correction.changes[0].delta, 4);
    assert.deepEqual(
      projectScoreSets(applyScoreOperation(pending, correction), matchId),
      [{ playerAScore: 10 }],
    );
  });

  test("lower and upper boundaries clamp the total rather than individual operations", () => {
    for (const score of [0, 99]) {
      const baseline = createScoreState([
        { id: matchId, sets: [{ playerAScore: score }] },
      ]);
      for (const order of [
        [operation(11, -1), operation(12, 1)],
        [operation(12, 1), operation(11, -1)],
      ]) {
        assert.deepEqual(
          projectScoreSets(
            order.reduce(applyScoreOperation, baseline),
            matchId,
          ),
          [{ playerAScore: score }],
        );
      }
    }
  });

  test("independent simultaneous clears retain the negative remainder", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 5 }] },
    ]);
    const state = [
      operation(11, localScoreDelta(5, null)),
      operation(12, localScoreDelta(5, null)),
      operation(13, 1),
    ].reduce(applyScoreOperation, baseline);
    assert.equal(rawScore(state, matchId, 0, "A"), -4n);
    assert.deepEqual(projectScoreSets(state, matchId), [{ playerAScore: 0 }]);
  });

  test("initial servers stay outside score operations and projected scores still select the next set", () => {
    const baseline = createScoreState([
      { id: matchId, sets: [{ playerAScore: 10, playerBScore: 7 }] },
    ]);
    const sets = projectScoreSets(
      applyScoreOperation(baseline, operation(11, 1)),
      matchId,
      [{ initialServer: "B" }],
    );
    assert.deepEqual(sets, [
      { initialServer: "B", playerAScore: 11, playerBScore: 7 },
    ]);
    assert.equal(activeDraftSetIndex(sets, scoringRuleForFormat("FT2")), 1);
  });

  test("active draft set index stays inside the scoring rule range", () => {
    assert.equal(
      activeDraftSetIndex(
        [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
          { playerAScore: 11, playerBScore: 9 },
        ],
        scoringRuleForFormat("FT1"),
      ),
      0,
    );
  });

  test("a partial draft score does not complete a set", () => {
    assert.equal(
      activeDraftSetIndex([{ playerAScore: 11 }], scoringRuleForFormat("FT2")),
      0,
    );
  });
});
