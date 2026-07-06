import assert from "node:assert/strict";
import test from "node:test";
import {
  clampActiveSetIndex,
  initialActiveSetIndex,
  initialMatchInputState,
  initialMatchSets,
} from "../src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts";
import {
  type SetScore,
  scoringRuleForFormat,
} from "../src/server/tournament.ts";

function draft(sets: SetScore[]) {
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

  assert.deepEqual(
    initialMatchSets({ draft: draft([draftSet]), sets: [savedSet] }, false),
    [draftSet],
  );
  assert.deepEqual(
    initialMatchSets({ draft: draft([draftSet]), sets: [savedSet] }, true),
    [savedSet],
  );
  assert.deepEqual(initialMatchSets({ draft: null, sets: [] }, false), [
    { playerAScore: 0, playerBScore: 0 },
  ]);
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

test("initial active set index follows final and draft state", () => {
  const scoringRule = scoringRuleForFormat("FT2");

  assert.equal(
    initialActiveSetIndex(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 0, playerBScore: 0 },
      ],
      true,
      scoringRule,
    ),
    1,
  );
  assert.equal(
    initialActiveSetIndex(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 4, playerBScore: 2 },
      ],
      false,
      scoringRule,
    ),
    1,
  );
});

test("active set index clamps to the scoring rule set range", () => {
  const scoringRule = scoringRuleForFormat("FT2");

  assert.equal(clampActiveSetIndex(-1, scoringRule), 0);
  assert.equal(clampActiveSetIndex(99, scoringRule), 2);
});
