import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "@ttscore/domain/match/rules";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import {
  clampActiveSetIndex,
  initialMatchInputState,
  nextMatchInputSetIndex,
} from "../app/features/room/m/[matchIndex]/match-input-sets-model.ts";

function draft(sets: DraftSetScore[]) {
  return {
    activeSetIndex: 0,
    matchId: "match",
    roomCode: "room",
    sets,
  };
}

describe("domain / match / match input sets model", () => {
  test("initial match input sets prefer live draft before final result", () => {
    const savedSet = { playerAScore: 11, playerBScore: 7 };
    const draftSet = { playerAScore: 4, playerBScore: 2 };
    const scoringRule = scoringRuleForFormat("FT2");

    assert.deepEqual(
      initialMatchInputState(
        { draft: draft([draftSet]), sets: [savedSet] },
        false,
        scoringRule,
      ).sets,
      [draftSet],
    );
    assert.deepEqual(
      initialMatchInputState(
        { draft: draft([draftSet]), sets: [savedSet] },
        true,
        scoringRule,
      ).sets,
      [savedSet],
    );
    assert.deepEqual(
      initialMatchInputState({ draft: null, sets: [] }, false, scoringRule)
        .sets,
      [{}],
    );
  });

  test("initial match input state preserves partial scores and explicit zero", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.deepEqual(
      initialMatchInputState(
        { draft: draft([{ playerAScore: 0 }]), sets: [] },
        false,
        scoringRule,
      ).sets,
      [{ playerAScore: 0 }],
    );
  });

  test("initial match input state keeps sets and active index together", () => {
    const draftSet = { playerAScore: 11, playerBScore: 7 };

    assert.deepEqual(
      initialMatchInputState(
        { draft: draft([draftSet]), sets: [] },
        false,
        scoringRuleForFormat("FT2"),
      ),
      {
        activeSetIndex: 1,
        sets: [draftSet],
      },
    );
  });

  test("initial match input state follows final and draft active set", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(
      initialMatchInputState(
        {
          draft: null,
          sets: [
            { playerAScore: 11, playerBScore: 7 },
            { playerAScore: 0, playerBScore: 0 },
          ],
        },
        true,
        scoringRule,
      ).activeSetIndex,
      1,
    );
    assert.equal(
      initialMatchInputState(
        {
          draft: draft([
            { playerAScore: 11, playerBScore: 7 },
            { playerAScore: 4, playerBScore: 2 },
          ]),
          sets: [],
        },
        false,
        scoringRule,
      ).activeSetIndex,
      1,
    );
  });

  test("active set index clamps to the scoring rule set range", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(clampActiveSetIndex(-1, scoringRule), 0);
    assert.equal(clampActiveSetIndex(99, scoringRule), 2);
  });

  test("next match input set follows a valid completed progress set", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 0,
        scoringRule,
        sets: [{ playerAScore: 11, playerBScore: 7 }],
      }),
      1,
    );
    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 0,
        scoringRule,
        sets: [{ playerAScore: 12, playerBScore: 10 }, {}],
      }),
      1,
    );
    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 1,
        scoringRule,
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 8, playerBScore: 11 },
        ],
      }),
      2,
    );
  });

  test("next match input set rejects incomplete and invalid scores", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 0,
        scoringRule,
        sets: [{ playerAScore: 11 }, { playerAScore: 0, playerBScore: 0 }],
      }),
      1,
    );
    for (const set of [
      { playerAScore: 10, playerBScore: 9 },
      { playerAScore: 17, playerBScore: 13 },
      {},
    ]) {
      assert.equal(
        nextMatchInputSetIndex({
          activeSetIndex: 0,
          scoringRule,
          sets: [set],
        }),
        null,
      );
    }
  });

  test("next match input set rejects past edits and later progress", () => {
    const scoringRule = scoringRuleForFormat("FT2");
    const completedSets = [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 8, playerBScore: 11 },
    ];

    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 0,
        scoringRule,
        sets: completedSets,
      }),
      null,
    );
    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 0,
        scoringRule,
        sets: [completedSets[0], { playerAScore: 1 }],
      }),
      null,
    );
  });

  test("next match input set rejects a decided match", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(
      nextMatchInputSetIndex({
        activeSetIndex: 1,
        scoringRule,
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 9 },
        ],
      }),
      null,
    );
  });
});
