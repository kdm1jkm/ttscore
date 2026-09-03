import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { HighestAppliedRevision } from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts";
import {
  applyCurrentSavedMatchResult,
  applyMatchRealtimeChange,
  applyMatchRealtimeSnapshot,
  applySavedMatchState,
  initialMatchRealtimeSnapshot,
  isSavedMatchResultCurrent,
  matchDraftSaveWarningMessage,
  matchRealtimeSnapshotFromSaved,
} from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeSnapshot,
} from "../../../src/domain/room/events.ts";

describe("domain / match / match score sync model", () => {
  const draft = {
    activeSetIndex: 0,
    matchId: "match",
    roomCode: "room",
    sets: [],
    updatedAt: 1,
  };

  test("saved draft or final state replaces the transient draft", () => {
    for (const kind of ["draft", "final"] as const) {
      const calls: string[] = [];
      applySavedMatchState(
        {
          draft,
          kind,
          matchId: "match",
          refreshRoom: kind === "final",
          revision: 2,
        },
        {
          clearRemoteDraft: () => calls.push("clear"),
          replaceWithRemote: () => calls.push("replace"),
        },
      );
      assert.deepEqual(calls, ["replace"]);
    }
  });

  test("saved clear state clears the transient draft", () => {
    const calls: string[] = [];
    applySavedMatchState(
      {
        kind: "clear",
        matchId: "match",
        refreshRoom: true,
        revision: 2,
      },
      {
        clearRemoteDraft: () => calls.push("clear"),
        replaceWithRemote: () => calls.push("replace"),
      },
    );
    assert.deepEqual(calls, ["clear"]);
  });

  test("saved final state keeps the final sets and marks the match completed", () => {
    const finalDraft = {
      ...draft,
      activeSetIndex: 2,
      sets: [
        { winner: "B" as const },
        { winner: "B" as const },
        { winner: "B" as const },
      ],
    };
    const snapshot = matchRealtimeSnapshotFromSaved(
      {
        draft: null,
        matchStatus: "in_progress",
        roomCompleted: false,
      },
      {
        draft: finalDraft,
        kind: "final",
        matchId: "match",
        refreshRoom: true,
        revision: 2,
      },
    );

    assert.equal(snapshot.matchStatus, "completed");
    assert.equal(snapshot.draft, finalDraft);
    assert.equal(snapshot.draft.sets.length, 3);
  });

  const roomCode = "A".repeat(22);
  const realtimeKey = "0190f000-0000-7000-8000-000000000010";
  const matchId = "0190f000-0000-7000-8000-000000000003";
  const memberAId = "0190f000-0000-7000-8000-000000000001";
  const memberBId = "0190f000-0000-7000-8000-000000000002";
  const match = {
    id: matchId,
    round_index: 1,
    sequence_index: 1,
    player_a_member_id: memberAId,
    player_b_member_id: memberBId,
    player_a_name: "Alpha",
    player_b_name: "Beta",
    status: "scheduled" as const,
    sets: [],
    draft: null,
  };

  function matchChange(
    input:
      | { status: "scheduled" }
      | {
          status: "in_progress";
          draft: {
            activeSetIndex: number;
            sets: Array<{
              initialServer?: "A" | "B";
              playerAScore: number;
              playerBScore: number;
            }>;
            updatedAt: string;
          };
        }
      | {
          status: "completed";
          sets: Array<{
            initialServer?: "A" | "B";
            playerAScore: number;
            playerBScore: number;
          }>;
        },
  ): RoomRealtimeChange {
    const identity = {
      id: matchId,
      roundIndex: 1,
      sequenceIndex: 1,
      playerA: { memberId: memberAId, displayName: "Alpha", skillLevel: 10 },
      playerB: { memberId: memberBId, displayName: "Beta", skillLevel: 8 },
    };
    const updatedMatch =
      input.status === "scheduled"
        ? { ...identity, status: input.status }
        : input.status === "in_progress"
          ? { ...identity, draft: input.draft, status: input.status }
          : { ...identity, sets: input.sets, status: input.status };
    return { kind: "match.updated", match: updatedMatch };
  }

  function canonicalSnapshot(
    status: "scheduled" | "in_progress" | "completed",
  ): RoomRealtimeSnapshot {
    const canonicalMatch =
      status === "scheduled"
        ? {
            id: matchId,
            round_index: 1,
            sequence_index: 1,
            player_a_member_id: memberAId,
            player_b_member_id: memberBId,
            player_a_name: "Alpha",
            player_b_name: "Beta",
            status,
            sets: [],
            draft: null,
          }
        : status === "in_progress"
          ? {
              id: matchId,
              round_index: 1,
              sequence_index: 1,
              player_a_member_id: memberAId,
              player_b_member_id: memberBId,
              player_a_name: "Alpha",
              player_b_name: "Beta",
              status,
              sets: [],
              draft: {
                roomCode: realtimeKey,
                matchId,
                activeSetIndex: 0,
                sets: [{ playerAScore: 3, playerBScore: 1 }],
                updatedAt: 123,
              },
            }
          : {
              id: matchId,
              round_index: 1,
              sequence_index: 1,
              player_a_member_id: memberAId,
              player_b_member_id: memberBId,
              player_a_name: "Alpha",
              player_b_name: "Beta",
              status,
              sets: [{ playerAScore: 11, playerBScore: 7 }],
              draft: null,
            };

    return {
      revision: 4,
      room: {
        code: realtimeKey,
        realtimeKey,
        name: "League",
        matchFormat: "FT2",
        phase: "completed",
        archived: false,
        scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
        handicap: { enabled: false },
        scoreMode: "detailed",
      },
      members: [],
      matches: [canonicalMatch],
      standings: [],
    };
  }

  test("delayed saved results read the live revision when they resolve", () => {
    const delayed = {
      draft,
      kind: "draft" as const,
      matchId: "match",
      refreshRoom: false,
      revision: 2,
    };
    let liveRevision = 1;
    let applied = 0;
    const highestAppliedRevision: HighestAppliedRevision = { current: null };
    const applyDelayed = () =>
      applyCurrentSavedMatchResult(
        delayed,
        () => liveRevision,
        highestAppliedRevision,
        () => {
          applied += 1;
        },
      );

    liveRevision = 3;
    assert.equal(applyDelayed(), false);
    assert.equal(applied, 0);
    liveRevision = 2;
    assert.equal(applyDelayed(), true);
    assert.equal(applied, 1);
    assert.equal(isSavedMatchResultCurrent(delayed, 1), true);
  });

  test("delayed canonical saved results do not overwrite a newer applied surface", () => {
    const revisionTwo = {
      draft: {
        ...draft,
        sets: [{ playerAScore: 11, playerBScore: 7 }],
      },
      kind: "draft" as const,
      matchId: "match",
      refreshRoom: false,
      revision: 3,
    };
    const revisionOne = {
      draft: {
        ...draft,
        sets: [{ playerAScore: 8, playerBScore: 11 }],
      },
      kind: "draft" as const,
      matchId: "match",
      refreshRoom: false,
      revision: 2,
    };
    const liveRevision = 1;
    const highestAppliedRevision: HighestAppliedRevision = { current: null };
    let surface = {
      revision: liveRevision,
      snapshot: initialMatchRealtimeSnapshot(match, roomCode, false),
    };
    const applySaved = (result: typeof revisionTwo) =>
      applyCurrentSavedMatchResult(
        result,
        () => liveRevision,
        highestAppliedRevision,
        (saved) => {
          surface = {
            revision: saved.revision,
            snapshot: matchRealtimeSnapshotFromSaved(surface.snapshot, saved),
          };
        },
      );

    assert.equal(applySaved(revisionTwo), true);
    assert.equal(highestAppliedRevision.current, revisionTwo.revision);
    assert.equal(applySaved(revisionOne), false);

    assert.equal(surface.revision, revisionTwo.revision);
    assert.equal(surface.snapshot.draft?.sets[0]?.playerAScore, 11);
    assert.equal(surface.snapshot.draft?.sets[0]?.playerBScore, 7);
  });

  test("saved results expose a consistent delivery warning message", () => {
    const saved = {
      draft,
      kind: "draft" as const,
      matchId: "match",
      realtimeWarning: "broadcast-delayed" as const,
      refreshRoom: false,
      revision: 2,
    };
    assert.equal(
      matchDraftSaveWarningMessage(saved),
      "점수는 저장됐지만 실시간 반영이 지연될 수 있습니다. 다른 기기는 새로고침하면 확인할 수 있습니다.",
    );
    assert.equal(
      matchDraftSaveWarningMessage({
        draft,
        kind: "draft",
        matchId: "match",
        refreshRoom: false,
        revision: 2,
      }),
      "",
    );
  });

  test("provisional match changes apply draft, clear, and final states", () => {
    let snapshot = initialMatchRealtimeSnapshot(match, roomCode, false);
    snapshot = applyMatchRealtimeChange(
      snapshot,
      matchChange({
        status: "in_progress",
        draft: {
          activeSetIndex: 0,
          sets: [{ initialServer: "B", playerAScore: 3, playerBScore: 1 }],
          updatedAt: "2026-07-17T00:00:00.000Z",
        },
      }),
      matchId,
      roomCode,
    );
    assert.equal(snapshot.draft?.sets[0]?.initialServer, "B");
    assert.equal(snapshot.draft?.sets[0]?.playerAScore, 3);
    assert.equal(snapshot.matchStatus, "in_progress");

    snapshot = applyMatchRealtimeChange(
      snapshot,
      matchChange({ status: "scheduled" }),
      matchId,
      roomCode,
    );
    assert.equal(snapshot.draft, null);
    assert.equal(snapshot.matchStatus, "scheduled");

    snapshot = applyMatchRealtimeChange(
      snapshot,
      matchChange({
        status: "completed",
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
        ],
      }),
      matchId,
      roomCode,
    );
    assert.equal(snapshot.draft?.activeSetIndex, 1);
    assert.equal(snapshot.draft?.sets.length, 2);
    assert.equal(snapshot.matchStatus, "completed");
  });

  test("provisional match changes ignore other matches and room completion", () => {
    const initial = initialMatchRealtimeSnapshot(match, roomCode, false);
    const otherMatch = matchChange({
      status: "completed",
      sets: [{ playerAScore: 11, playerBScore: 7 }],
    });
    if (otherMatch.kind === "match.updated") {
      otherMatch.match.id = "0190f000-0000-7000-8000-000000000004";
    }
    assert.equal(
      applyMatchRealtimeChange(initial, otherMatch, matchId, roomCode),
      initial,
    );

    const completed = applyMatchRealtimeChange(
      initial,
      { kind: "room.completed", phase: "completed" },
      matchId,
      roomCode,
    );
    assert.equal(completed.roomCompleted, true);
  });

  test("authoritative match snapshot replaces the target surface", () => {
    const snapshot = applyMatchRealtimeSnapshot(
      initialMatchRealtimeSnapshot(match, roomCode, false),
      canonicalSnapshot("in_progress"),
      matchId,
      roomCode,
    );
    assert.ok(snapshot);
    assert.equal(snapshot.matchStatus, "in_progress");
    assert.equal(snapshot.roomCompleted, true);
    assert.equal(snapshot.draft?.roomCode, roomCode);
    assert.equal(snapshot.draft?.updatedAt, 123);
    assert.equal(snapshot.draft?.sets[0]?.playerAScore, 3);
  });
});
