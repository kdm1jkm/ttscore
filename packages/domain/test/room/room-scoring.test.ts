import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import {
  activeDraftSetIndex,
  draftSetsOrFallback,
  parseDraftSetsJson,
  sanitizeDraftSets,
} from "../../src/room/scoring.ts";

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

  test("an omitted opponent score is zero and 11:0 completes a set", () => {
    assert.equal(
      activeDraftSetIndex([{ playerAScore: 11 }], scoringRuleForFormat("FT2")),
      1,
    );
  });
});
