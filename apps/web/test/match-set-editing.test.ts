import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "@ttscore/domain/match/rules";
import {
  applyPointOp,
  createLiveMatch,
  projectLiveSets,
} from "@ttscore/domain/room/live-score";
import {
  editableSetsForMatch,
  keptEditedTargetAfterSave,
  matchDraftSaveInput,
  updatedEditedSetTargetScore,
} from "../app/features/room/_matches/match-set-editing.ts";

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
      sequence_index: 1,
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

  test("the editor retains raw scores after gaps without generating edits", () => {
    const match = {
      draft: null,
      id: "m",
      sequence_index: 1,
      player_a_member_id: "a",
      player_b_member_id: "b",
      player_a_name: "A",
      player_b_name: "B",
      status: "in_progress" as const,
      sets: [],
    };
    const originalSets = [
      { playerAScore: 11, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 8, playerBScore: 5 },
    ];
    const sets = editableSetsForMatch(
      match,
      {
        m: {
          roomCode: "r",
          matchId: "m",
          activeSetIndex: 0,
          sets: originalSets,
        },
      },
      scoringRuleForFormat("FT2"),
    );
    assert.deepEqual(sets, originalSets);
    assert.equal(
      matchDraftSaveInput({
        match,
        sets,
        originalSets,
        roomCode: "r",
        id: "op",
      }),
      null,
    );
  });

  test("set editing fixes a changed-cell batch against captured scores", () => {
    const matchId = "0190f000-0000-7000-8000-000000000003";
    const originalSets = Object.freeze([
      { playerAScore: 5, playerBScore: 3 },
      { playerAScore: 0, playerBScore: 0 },
    ]);
    const sets = [
      { playerAScore: 10, playerBScore: 4 },
      { playerAScore: 0, playerBScore: 0 },
    ];
    const input = matchDraftSaveInput({
      match: { id: matchId },
      roomCode: "room",
      originalSets,
      sets,
      id: "0190f000-0000-7000-8000-000000000099",
    });
    assert.ok(input);
    assert.deepEqual(input.operation.changes, [
      { setIndex: 0, player: "A", delta: 5 },
      { setIndex: 0, player: "B", delta: 1 },
    ]);
    let state = createLiveMatch({
      matchId,
      cells: [{ setIndex: 0, aRaw: 5, bRaw: 3 }],
    });
    state = applyPointOp(state, {
      opId: "other",
      matchId,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    }).match;
    state = applyPointOp(state, input.operation).match;
    assert.deepEqual(projectLiveSets([], state)[0], {
      playerAScore: 11,
      playerBScore: 4,
    });
    assert.equal(originalSets[0].playerAScore, 5);
    assert.equal(
      matchDraftSaveInput({
        match: { id: matchId },
        roomCode: "room",
        originalSets,
        sets: originalSets,
        id: "0190f000-0000-7000-8000-000000000101",
      }),
      null,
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
