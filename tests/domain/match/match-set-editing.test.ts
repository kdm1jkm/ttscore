import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  editableSetsForMatch,
  keptEditedTargetAfterSave,
  matchDraftSaveInput,
  updatedEditedSetTargetScore,
} from "../../../src/app/r/[roomCode]/_matches/match-set-editing.ts";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";

describe("domain / match / match set editing", () => {
  test("match set editing updates the open edit target score", () => {
    const target = {
      match: { id: "match" },
      setIndex: 1,
      sets: [
        { playerAScore: 10, playerBScore: 8 },
        { playerAScore: 2, playerBScore: 3 },
      ],
      value: "kept",
    };

    assert.deepEqual(
      updatedEditedSetTargetScore(null, "A", () => 3),
      null,
    );
    assert.deepEqual(
      updatedEditedSetTargetScore(target, "B", (current) => current + 120),
      {
        match: { id: "match" },
        setIndex: 1,
        sets: [
          { playerAScore: 10, playerBScore: 8 },
          { playerAScore: 2, playerBScore: 99 },
        ],
        value: "kept",
      },
    );
  });

  test("match set editing pads editable sets from a draft", () => {
    const match = {
      draft: null,
      id: "match",
      player_a_member_id: "a",
      player_a_name: "A",
      player_b_member_id: "b",
      player_b_name: "B",
      sets: [],
      status: "scheduled" as const,
    };

    assert.deepEqual(
      editableSetsForMatch(
        match,
        {
          match: {
            activeSetIndex: 0,
            matchId: "match",
            roomCode: "room",
            sets: [{ playerAScore: 3, playerBScore: 4 }],
          },
        },
        scoringRuleForFormat("FT2"),
      ),
      [
        { playerAScore: 3, playerBScore: 4 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 0 },
      ],
    );
  });

  test("match set editing builds draft save input with active set", () => {
    assert.deepEqual(
      matchDraftSaveInput({
        match: { id: "match" },
        roomCode: "room",
        scoringRule: scoringRuleForFormat("FT2"),
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 4, playerBScore: 2 },
        ],
      }),
      {
        activeSetIndex: 1,
        matchId: "match",
        roomCode: "room",
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 4, playerBScore: 2 },
        ],
      },
    );
  });

  test("match set editing keeps the open target only when the saved set still matches", () => {
    const current = { match: { id: "match" }, setIndex: 1, value: "current" };
    const saved = { match: { id: "match" }, setIndex: 1, value: "saved" };

    assert.equal(keptEditedTargetAfterSave(current, saved), saved);
    assert.equal(
      keptEditedTargetAfterSave(current, {
        match: { id: "other" },
        setIndex: 1,
        value: "saved",
      }),
      current,
    );
    assert.equal(
      keptEditedTargetAfterSave(current, {
        match: { id: "match" },
        setIndex: 2,
        value: "saved",
      }),
      current,
    );
    assert.equal(keptEditedTargetAfterSave(null, saved), null);
  });
});
