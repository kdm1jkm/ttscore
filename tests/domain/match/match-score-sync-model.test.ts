import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyCurrentSavedMatchResult,
  type HighestAppliedRevision,
  initialMatchRealtimeSnapshot,
  isSavedMatchResultCurrent,
  matchDraftSaveWarningMessage,
} from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts";
import type { RoomRealtimeSnapshot } from "../../../src/domain/room/events.ts";
import type { MatchDraftSaveResult } from "../../../src/domain/room/match-results.ts";
import { createScoreState } from "../../../src/domain/room/score-crdt.ts";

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

function savedDraft(revision: number, playerAScore = 5): MatchDraftSaveResult {
  const sets = [{ playerAScore, playerBScore: 3, initialServer: "B" as const }];
  const draft = { activeSetIndex: 0, matchId, roomCode, sets, updatedAt: 1 };
  const snapshot: RoomRealtimeSnapshot = {
    revision,
    scoreState: createScoreState([{ id: matchId, sets }]),
    room: {
      code: realtimeKey,
      realtimeKey,
      name: "League",
      matchFormat: "FT2",
      phase: "league",
      archived: false,
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: false },
      scoreMode: "detailed",
      scheduleKind: "round_robin",
    },
    members: [
      { id: memberAId, displayName: "Alpha", skillLevel: 10 },
      { id: memberBId, displayName: "Beta", skillLevel: 8 },
    ],
    matches: [
      {
        ...match,
        status: "in_progress",
        draft: { ...draft, roomCode: realtimeKey },
      },
    ],
    standings: [],
  };
  return {
    kind: "draft",
    draft,
    matchId,
    refreshRoom: false,
    revision,
    snapshot,
  };
}

describe("domain / match / match score sync model", () => {
  test("initial surface preserves an entered draft and serve", () => {
    const saved = savedDraft(2);
    assert.ok("draft" in saved);
    const surface = initialMatchRealtimeSnapshot(
      { ...match, status: "in_progress", draft: saved.draft },
      roomCode,
      false,
    );
    assert.equal(surface.draft, saved.draft);
    assert.equal(surface.matchStatus, "in_progress");
    assert.equal(surface.draft.sets[0].initialServer, "B");
  });

  test("initial final surface preserves detailed and winner-only results", () => {
    const detailed = initialMatchRealtimeSnapshot(
      {
        ...match,
        status: "corrected",
        sets: [
          { playerAScore: 11, playerBScore: 7, initialServer: "A" },
          { playerAScore: 11, playerBScore: 8 },
        ],
      },
      roomCode,
      true,
    );
    assert.equal(detailed.matchStatus, "corrected");
    assert.equal(detailed.roomCompleted, true);
    assert.equal(detailed.draft?.sets[0].initialServer, "A");
    assert.equal(detailed.draft?.activeSetIndex, 1);
    const winnerOnly = initialMatchRealtimeSnapshot(
      {
        ...match,
        status: "completed",
        sets: [{ winner: "B" }, { winner: "B" }],
      },
      roomCode,
      true,
    );
    assert.equal(winnerOnly.matchStatus, "completed");
    assert.deepEqual(winnerOnly.draft?.sets, [
      { winner: "B" },
      { winner: "B" },
    ]);
    assert.equal(winnerOnly.draft?.roomCode, roomCode);
  });

  test("delayed saved results read the live revision at resolution", () => {
    const delayed = savedDraft(2);
    let liveRevision = 1;
    let applied = 0;
    const highest: HighestAppliedRevision = { current: null };
    const applyDelayed = () =>
      applyCurrentSavedMatchResult(
        delayed,
        () => liveRevision,
        highest,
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

  test("old and duplicate canonical responses do not overwrite a newer applied surface", () => {
    const newer = savedDraft(3, 10);
    const older = savedDraft(2, 6);
    const highest: HighestAppliedRevision = { current: null };
    let displayed = 0;
    const apply = (result: MatchDraftSaveResult) =>
      applyCurrentSavedMatchResult(
        result,
        () => 1,
        highest,
        (saved) => {
          displayed =
            saved.snapshot.matches[0].draft?.sets[0].playerAScore ?? 0;
        },
      );
    assert.equal(apply(newer), true);
    assert.equal(highest.current, 3);
    assert.equal(apply(older), false);
    assert.equal(apply(newer), false);
    assert.equal(displayed, 10);
  });

  test("saved results retain delivery warning text", () => {
    assert.equal(
      matchDraftSaveWarningMessage({
        ...savedDraft(2),
        realtimeWarning: "broadcast-delayed",
      }),
      "점수는 저장됐지만 실시간 반영이 지연될 수 있습니다. 다른 기기는 새로고침하면 확인할 수 있습니다.",
    );
    assert.equal(matchDraftSaveWarningMessage(savedDraft(2)), "");
  });
});
