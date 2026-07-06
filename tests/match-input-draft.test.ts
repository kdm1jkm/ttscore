import assert from "node:assert/strict";
import test from "node:test";
import { displaySideScoreChangeInput } from "../src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts";
import {
  type MatchInputNames,
  matchInputDisplay,
  matchInputSetCards,
} from "../src/app/r/[roomCode]/m/[matchIndex]/match-input-draft.ts";
import {
  matchInputGuidance,
  matchInputValidationMessages,
  validateLocalSets,
  validateSetCompletion,
} from "../src/app/r/[roomCode]/m/[matchIndex]/match-input-validation.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

const match = {
  player_a_name: "A",
  player_b_name: "B",
} satisfies MatchInputNames;

test("match input display maps swapped sides and padded set cards", () => {
  assert.deepEqual(
    matchInputDisplay({
      currentSet: { playerAScore: 3, playerBScore: 7 },
      match,
      scoringRule: scoringRuleForFormat("FT2"),
      sets: [{ playerAScore: 3, playerBScore: 7 }],
      swapped: true,
    }),
    {
      leftName: "B",
      leftScore: 7,
      rightName: "A",
      rightScore: 3,
      setCards: [
        { index: 0, leftScore: 7, rightScore: 3 },
        { index: 1, leftScore: 0, rightScore: 0 },
        { index: 2, leftScore: 0, rightScore: 0 },
      ],
    },
  );
});

test("match input set cards pad and map display sides", () => {
  assert.deepEqual(
    matchInputSetCards({
      scoringRule: scoringRuleForFormat("FT2"),
      sets: [{ playerAScore: 3, playerBScore: 7 }],
      swapped: true,
    }),
    [
      { index: 0, leftScore: 7, rightScore: 3 },
      { index: 1, leftScore: 0, rightScore: 0 },
      { index: 2, leftScore: 0, rightScore: 0 },
    ],
  );
});

test("match input maps display-side score changes to player payloads", () => {
  assert.deepEqual(
    displaySideScoreChangeInput({
      activeSetIndex: 2,
      delta: 1,
      matchId: "match",
      roomCode: "room",
      side: "left",
      swapped: true,
    }),
    {
      delta: 1,
      matchId: "match",
      player: "B",
      roomCode: "room",
      score: undefined,
      setIndex: 2,
    },
  );
});

test("match input validation keeps guidance messages simple", () => {
  const rule = scoringRuleForFormat("FT2");

  assert.deepEqual(
    validateSetCompletion({ playerAScore: 10, playerBScore: 9 }, rule),
    {
      ok: false,
      message: matchInputValidationMessages.incompleteSet,
    },
  );
  assert.deepEqual(
    validateSetCompletion({ playerAScore: 17, playerBScore: 13 }, rule),
    {
      ok: false,
      message: matchInputValidationMessages.invalidScore,
    },
  );
  assert.deepEqual(
    validateLocalSets(
      [
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 11, playerBScore: 9 },
      ],
      rule,
    ),
    { ok: true, message: matchInputValidationMessages.ok },
  );
  assert.equal(
    matchInputGuidance({
      currentSet: { playerAScore: 10, playerBScore: 9 },
      rule,
      sets: [{ playerAScore: 10, playerBScore: 9 }],
    }),
    matchInputValidationMessages.incompleteSet,
  );
  assert.equal(
    matchInputGuidance({
      currentSet: { playerAScore: 11, playerBScore: 8 },
      rule,
      sets: [{ playerAScore: 11, playerBScore: 8 }],
    }),
    "",
  );
});
