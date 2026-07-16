import assert from "node:assert/strict";
import test from "node:test";
import {
  clampActiveSetIndex,
  initialMatchInputState,
} from "../src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts";
import type { DraftSetScore } from "../src/domain/room-scoring.ts";
import { scoringRuleForFormat } from "../src/domain/tournament.ts";

function draft(sets: DraftSetScore[]) {
  return {
    activeSetIndex: 0,
    matchId: "match",
    roomCode: "room",
    sets,
  };
}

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
    initialMatchInputState({ draft: null, sets: [] }, false, scoringRule).sets,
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
