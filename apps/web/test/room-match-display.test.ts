import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "@ttscore/domain/match/rules";
import type { MatchStatus, SetScore } from "@ttscore/domain/match/types";
import { displayMatches } from "../app/features/room/_matches/room-match-display.ts";
import { matchDisplay } from "../app/features/room/_matches/room-match-summary.ts";
import {
  draftSetScores,
  matchOrderIndexById,
  sourceDraftForMatch,
  sourceSetsForMatch,
  withMatchDraft,
  withoutMatchDraft,
} from "../app/features/room/_matches/room-match-utils.ts";

type Match = {
  draft: {
    activeSetIndex: number;
    matchId: string;
    roomCode: string;
    sets: SetScore[];
  } | null;
  id: string;
  player_a_member_id: string;
  player_b_member_id: string;
  sequence_index: number;
  sets: SetScore[];
  status: MatchStatus;
};

function match(input: Partial<Match> = {}): Match {
  return {
    draft: null,
    id: "match",
    status: "scheduled",
    sequence_index: 1,
    player_a_member_id: "a",
    player_b_member_id: "b",
    sets: [],
    ...input,
  };
}

describe("domain / match / room match display", () => {
  test("draft score compatibility view keeps explicit zero while filling legacy slots", () => {
    assert.deepEqual(draftSetScores([{ playerAScore: 0 }, {}]), [
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 0 },
    ]);
  });

  test("match display sorting keeps status order before match order", () => {
    const matches = displayMatches({
      isCompleted: false,
      matchDrafts: {
        active: {
          activeSetIndex: 0,
          matchId: "active",
          roomCode: "room",
          sets: [{ playerAScore: 4, playerBScore: 2 }],
        },
      },
      matches: [
        match({ id: "done", sequence_index: 1, status: "completed" }),
        match({ id: "scheduled", sequence_index: 2, status: "scheduled" }),
        match({ id: "active", sequence_index: 3, status: "scheduled" }),
      ],
      scoringRule: scoringRuleForFormat("FT2"),
      sortMode: "status",
    });

    assert.deepEqual(
      matches.map((candidate) => candidate.id),
      ["active", "scheduled", "done"],
    );
  });

  test("match status display sort value prioritizes active matches", () => {
    const matches = displayMatches({
      isCompleted: false,
      matchDrafts: {
        active: {
          activeSetIndex: 0,
          matchId: "active",
          roomCode: "room",
          sets: [{ playerAScore: 4, playerBScore: 2 }],
        },
      },
      matches: [
        match({ id: "completed", sequence_index: 3, status: "completed" }),
        match({ id: "corrected", sequence_index: 4, status: "corrected" }),
        match({ id: "active", sequence_index: 1, status: "scheduled" }),
        match({ id: "scheduled", sequence_index: 2, status: "scheduled" }),
      ],
      scoringRule: scoringRuleForFormat("FT2"),
      sortMode: "status",
    });

    assert.deepEqual(
      matches.map((candidate) => candidate.id),
      ["active", "scheduled", "completed", "corrected"],
    );
  });

  test("match display hides unfinished matches after room completion", () => {
    const matches = displayMatches({
      isCompleted: true,
      matchDrafts: {},
      matches: [
        match({ id: "done", sequence_index: 1, status: "completed" }),
        match({ id: "corrected", sequence_index: 2, status: "corrected" }),
        match({ id: "active", sequence_index: 3, status: "in_progress" }),
        match({ id: "scheduled", sequence_index: 4, status: "scheduled" }),
      ],
      scoringRule: scoringRuleForFormat("FT2"),
      sortMode: "index",
    });

    assert.deepEqual(
      matches.map((candidate) => candidate.id),
      ["done", "corrected"],
    );
  });

  test("match order index map uses one-based match order", () => {
    assert.deepEqual(
      [...matchOrderIndexById([{ id: "first" }, { id: "second" }])],
      [
        ["first", 1],
        ["second", 2],
      ],
    );
  });

  test("match source draft prefers live drafts and ignores final matches", () => {
    const savedDraft = {
      activeSetIndex: 0,
      matchId: "match",
      roomCode: "room",
      sets: [{ playerAScore: 1, playerBScore: 0 }],
    };
    const liveDraft = {
      activeSetIndex: 0,
      matchId: "match",
      roomCode: "room",
      sets: [{ playerAScore: 2, playerBScore: 0 }],
    };

    assert.equal(
      sourceDraftForMatch(
        match({
          draft: savedDraft,
          id: "match",
          sequence_index: 1,
          status: "scheduled",
        }),
        { match: liveDraft },
      ),
      liveDraft,
    );
    assert.equal(
      sourceDraftForMatch(
        match({
          draft: savedDraft,
          id: "match",
          sequence_index: 1,
          status: "completed",
        }),
        { match: liveDraft },
      ),
      null,
    );
  });

  test("match source sets use empty drafts only when requested", () => {
    const savedSets = [{ playerAScore: 11, playerBScore: 7 }];
    const draft = {
      activeSetIndex: 0,
      matchId: "match",
      roomCode: "room",
      sets: [] as SetScore[],
    };
    const currentMatch = match({
      draft,
      id: "match",
      sequence_index: 1,
      sets: savedSets,
      status: "scheduled",
    });

    assert.equal(sourceSetsForMatch(currentMatch, {}).length, 0);
    assert.deepEqual(
      sourceSetsForMatch(currentMatch, {}, { preferEmptyDraft: false }),
      savedSets,
    );

    draft.sets = [{ playerAScore: 0, playerBScore: 0 }];
    assert.deepEqual(
      sourceSetsForMatch(currentMatch, {}, { preferEmptyDraft: false }),
      draft.sets,
    );
  });

  test("match draft map helpers add and remove drafts immutably", () => {
    const draft = {
      activeSetIndex: 0,
      matchId: "match",
      roomCode: "room",
      sets: [{ playerAScore: 1, playerBScore: 0 }],
    };
    const current = {};
    const added = withMatchDraft(current, draft);

    assert.deepEqual(current, {});
    assert.deepEqual(added, { match: draft });
    assert.deepEqual(withoutMatchDraft(added, "match"), {});
  });

  test("match set display uses completed sets plus the current progress set", () => {
    const display = matchDisplay(
      match({ id: "active", sequence_index: 1, status: "scheduled" }),
      {
        active: {
          activeSetIndex: 1,
          matchId: "active",
          roomCode: "room",
          sets: [
            { playerAScore: 11, playerBScore: 7 },
            { playerAScore: 4, playerBScore: 2 },
          ],
        },
      },
      scoringRuleForFormat("FT2"),
    ).setDisplay;

    assert.equal(display.setScore, "1:0");
    assert.deepEqual(display.sets, [
      { index: 0, playerAScore: 11, playerBScore: 7 },
      { index: 1, playerAScore: 4, playerBScore: 2 },
    ]);
  });

  test("match set display marks a reverted set saved with an unreachable score", () => {
    const display = matchDisplay(
      match({
        draft: {
          activeSetIndex: 1,
          matchId: "match",
          roomCode: "room",
          sets: [
            { playerAScore: 11, playerBScore: 0 },
            { playerAScore: 11, playerBScore: 15 },
          ],
        },
        status: "in_progress",
      }),
      {},
      scoringRuleForFormat("FT2"),
    ).setDisplay;

    assert.equal(display.setScore, "1:0");
    assert.deepEqual(display.sets, [
      { index: 0, playerAScore: 11, playerBScore: 0 },
      { index: 1, playerAScore: 11, playerBScore: 15, invalid: true },
    ]);
  });

  test("match set window status follows visible set progress", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.equal(matchDisplay(match(), {}, scoringRule).status, "scheduled");
    assert.equal(
      matchDisplay(
        match({ id: "active" }),
        {
          active: {
            activeSetIndex: 0,
            matchId: "active",
            roomCode: "room",
            sets: [{ playerAScore: 4, playerBScore: 2 }],
          },
        },
        scoringRule,
      ).status,
      "in_progress",
    );
    assert.equal(
      matchDisplay(
        match({ id: "complete" }),
        {
          complete: {
            activeSetIndex: 1,
            matchId: "complete",
            roomCode: "room",
            sets: [
              { playerAScore: 11, playerBScore: 7 },
              { playerAScore: 11, playerBScore: 8 },
            ],
          },
        },
        scoringRule,
      ).status,
      "completed",
    );
  });

  test("match set score text separates empty, progress, and completed states", () => {
    assert.equal(
      matchDisplay(match(), {}, scoringRuleForFormat("FT2")).setDisplay
        .setScore,
      "-",
    );
    assert.equal(
      matchDisplay(
        match({ id: "progress" }),
        {
          progress: {
            activeSetIndex: 0,
            matchId: "progress",
            roomCode: "room",
            sets: [{ playerAScore: 4, playerBScore: 2 }],
          },
        },
        scoringRuleForFormat("FT2"),
      ).setDisplay.setScore,
      "0:0",
    );
    assert.equal(
      matchDisplay(
        match({
          sets: [
            { playerAScore: 11, playerBScore: 7 },
            { playerAScore: 11, playerBScore: 8 },
          ],
          status: "completed",
        }),
        {},
        scoringRuleForFormat("FT2"),
      ).setDisplay.setScore,
      "2:0",
    );
  });
});
