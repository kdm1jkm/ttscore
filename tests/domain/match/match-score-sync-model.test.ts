import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyMatchRealtimeEvent,
  applySavedMatchState,
  initialMatchRealtimeSnapshot,
  matchRealtimeSnapshotFromSaved,
} from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts";
import type { RoomRealtimeEvent } from "../../../src/domain/room-events.ts";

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

  function matchEvent(
    revision: number,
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
  ): RoomRealtimeEvent {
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

    return {
      roomCode,
      revision,
      change: {
        kind: "match.updated" as const,
        match: updatedMatch,
      },
    };
  }

  test("match realtime snapshots apply draft, clear, and final states", () => {
    let snapshot = initialMatchRealtimeSnapshot(match, roomCode, false);
    snapshot = applyMatchRealtimeEvent(
      snapshot,
      matchEvent(2, {
        status: "in_progress",
        draft: {
          activeSetIndex: 0,
          sets: [{ initialServer: "B", playerAScore: 3, playerBScore: 1 }],
          updatedAt: "2026-07-17T00:00:00.000Z",
        },
      }),
      matchId,
    );
    assert.equal(snapshot.draft?.sets[0]?.initialServer, "B");
    assert.equal(snapshot.draft?.sets[0]?.playerAScore, 3);
    assert.equal(snapshot.matchStatus, "in_progress");

    snapshot = applyMatchRealtimeEvent(
      snapshot,
      matchEvent(3, { status: "scheduled" }),
      matchId,
    );
    assert.equal(snapshot.draft, null);
    assert.equal(snapshot.matchStatus, "scheduled");

    snapshot = applyMatchRealtimeEvent(
      snapshot,
      matchEvent(4, {
        status: "completed",
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
        ],
      }),
      matchId,
    );
    assert.equal(snapshot.draft?.activeSetIndex, 1);
    assert.equal(snapshot.draft?.sets.length, 2);
    assert.equal(snapshot.matchStatus, "completed");
  });

  test("match realtime snapshots apply room completion and ignore other matches", () => {
    const initial = initialMatchRealtimeSnapshot(match, roomCode, false);
    const otherMatch = matchEvent(2, {
      status: "completed",
      sets: [{ playerAScore: 11, playerBScore: 7 }],
    });
    otherMatch.change.match.id = "0190f000-0000-7000-8000-000000000004";
    assert.equal(
      applyMatchRealtimeEvent(initial, otherMatch, matchId),
      initial,
    );

    const completed = applyMatchRealtimeEvent(
      initial,
      {
        roomCode,
        revision: 3,
        change: { kind: "room.completed", phase: "completed" },
      },
      matchId,
    );
    assert.equal(completed.roomCompleted, true);
  });
});
