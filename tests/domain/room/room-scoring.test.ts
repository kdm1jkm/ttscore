import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";
import {
  activeDraftSetIndex,
  applyDraftScoreChangeResult,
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

  test("draft score changes extend sets and clamp scores", () => {
    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 10, playerBScore: 8 }],
        { delta: 3, player: "A", setIndex: 2 },
        scoringRuleForFormat("FT2"),
      ).sets,
      [{ playerAScore: 10, playerBScore: 8 }, {}, { playerAScore: 3 }],
    );

    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 10, playerBScore: 8 }],
        { player: "B", score: 120, setIndex: 0 },
        scoringRuleForFormat("FT2"),
      ).sets,
      [{ playerAScore: 10, playerBScore: 99 }],
    );
  });

  test("draft score step changes validate target and merge on current score", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 5, playerBScore: 8 }],
        {
          delta: 1,
          intent: "step",
          observedScore: 3,
          player: "A",
          score: 4,
          setIndex: 0,
        },
        scoringRule,
      ).sets,
      [{ playerAScore: 6, playerBScore: 8 }],
    );
    assert.throws(
      () =>
        applyDraftScoreChangeResult(
          [{ playerAScore: 3 }],
          {
            delta: 1,
            intent: "step",
            observedScore: 3,
            player: "A",
            score: 5,
            setIndex: 0,
          },
          scoringRule,
        ),
      /점수 변경 요청이 현재 입력값과 일치하지 않습니다./,
    );
  });

  test("draft score set and clear changes keep absolute target intent", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 7 }],
        {
          delta: 2,
          intent: "set",
          observedScore: 4,
          player: "A",
          score: 6,
          setIndex: 0,
        },
        scoringRule,
      ).sets,
      [{ playerAScore: 6 }],
    );
    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 7 }],
        {
          intent: "clear",
          observedScore: 7,
          player: "A",
          score: null,
          setIndex: 0,
        },
        scoringRule,
      ).sets,
      [{}],
    );
  });

  test("draft score changes preserve zero and remove only an explicitly cleared side", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.deepEqual(
      applyDraftScoreChangeResult(
        [],
        { player: "A", score: 0, setIndex: 0 },
        scoringRule,
      ).sets,
      [{ playerAScore: 0 }],
    );
    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 0, playerBScore: 4 }],
        { player: "A", score: null, setIndex: 0 },
        scoringRule,
      ).sets,
      [{ playerBScore: 4 }],
    );
  });

  test("draft score changes preserve the initial server SOT", () => {
    const result = applyDraftScoreChangeResult(
      [{ initialServer: "B", playerAScore: 2, playerBScore: 1 }],
      { delta: 1, player: "B", setIndex: 0 },
      scoringRuleForFormat("FT2"),
    );

    assert.deepEqual(result.sets, [
      { initialServer: "B", playerAScore: 2, playerBScore: 2 },
    ]);
  });

  test("draft score change result includes the next active set", () => {
    assert.deepEqual(
      applyDraftScoreChangeResult(
        [{ playerAScore: 10, playerBScore: 7 }],
        { delta: 1, player: "A", setIndex: 0 },
        scoringRuleForFormat("FT2"),
      ),
      {
        activeSetIndex: 1,
        sets: [{ playerAScore: 11, playerBScore: 7 }],
      },
    );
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
