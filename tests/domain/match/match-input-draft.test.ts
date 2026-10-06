import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  displaySideScoreChangeInput,
  scoreControlDisplayValue,
} from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts";
import {
  type MatchInputNames,
  matchInputDisplay,
} from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-input-draft.ts";
import { matchInputGuidance } from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-input-validation.ts";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";

const match = {
  player_a_name: "A",
  player_b_name: "B",
} satisfies MatchInputNames;
const matchId = "0190f000-0000-7000-8000-000000000003";
const id = "0190f000-0000-7000-8000-000000000099";

describe("domain / match / match input draft", () => {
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
          { index: 1, leftScore: undefined, rightScore: undefined },
          { index: 2, leftScore: undefined, rightScore: undefined },
        ],
      },
    );
  });

  test("match input display keeps a blank score distinct from an entered zero", () => {
    assert.deepEqual(
      matchInputDisplay({
        currentSet: { playerAScore: 0 },
        match,
        scoringRule: scoringRuleForFormat("FT2"),
        sets: [{ playerAScore: 0 }],
        swapped: false,
      }),
      {
        leftName: "A",
        leftScore: 0,
        rightName: "B",
        rightScore: undefined,
        setCards: [
          { index: 0, leftScore: 0, rightScore: undefined },
          { index: 1, leftScore: undefined, rightScore: undefined },
          { index: 2, leftScore: undefined, rightScore: undefined },
        ],
      },
    );
  });

  test("match score controls display a blank score as zero", () => {
    assert.equal(scoreControlDisplayValue(undefined), 0);
    assert.equal(scoreControlDisplayValue(0), 0);
    assert.equal(scoreControlDisplayValue(7), 7);
  });

  test("match input maps display-side score changes to player payloads", () => {
    assert.deepEqual(
      displaySideScoreChangeInput({
        activeSetIndex: 2,
        id,
        generation: matchId,
        currentSet: { playerAScore: 3, playerBScore: 5 },
        delta: 1,
        matchId,
        roomCode: "room",
        side: "left",
        swapped: true,
      }),
      {
        id,
        generation: matchId,
        matchId,
        roomCode: "room",
        changes: [{ setIndex: 2, player: "B", delta: 1 }],
      },
    );
  });

  test("match input maps clearing to a fixed delta toward zero", () => {
    assert.deepEqual(
      displaySideScoreChangeInput({
        activeSetIndex: 0,
        id,
        generation: matchId,
        currentSet: { playerAScore: 4, playerBScore: 9 },
        matchId,
        roomCode: "room",
        score: null,
        side: "right",
        swapped: false,
      }),
      {
        id,
        generation: matchId,
        matchId,
        roomCode: "room",
        changes: [{ setIndex: 0, player: "B", delta: -9 }],
      },
    );
  });

  test("match input validation keeps guidance messages simple", () => {
    const rule = scoringRuleForFormat("FT2");

    assert.equal(
      matchInputGuidance({
        currentSet: { playerAScore: 10, playerBScore: 9 },
        rule,
        sets: [{ playerAScore: 10, playerBScore: 9 }],
      }),
      "세트가 끝나지 않았습니다.",
    );
    assert.equal(
      matchInputGuidance({
        currentSet: { playerAScore: 17, playerBScore: 13 },
        rule,
        sets: [{ playerAScore: 17, playerBScore: 13 }],
      }),
      "잘못된 점수입니다.",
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
});
