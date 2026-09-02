import type {
  MatchStatus,
  SetScore,
} from "../../../../../domain/match/types.ts";
import type { RoomDocumentMatch } from "../../../../../domain/room/document.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeSnapshot,
} from "../../../../../domain/room/events.ts";
import type { MatchDraftSaveResult } from "../../../../../domain/room/match-results.ts";
import type {
  MatchDraft,
  MatchTableMatch,
} from "../../_matches/room-match-utils";

export type SavedMatchStateTarget = {
  clearRemoteDraft: () => void;
  replaceWithRemote: (draft: MatchDraft) => void;
};

export type HighestAppliedRevision = {
  current: number | null;
};

export type MatchRealtimeSnapshot = {
  draft: MatchDraft | null;
  matchStatus: MatchStatus;
  roomCompleted: boolean;
};

export function isSavedMatchResultCurrent(
  result: MatchDraftSaveResult,
  liveRevision: number,
) {
  return result.revision >= liveRevision;
}

export function applyCurrentSavedMatchResult(
  result: MatchDraftSaveResult,
  getLiveRevision: () => number,
  highestAppliedRevision: HighestAppliedRevision,
  apply: (result: MatchDraftSaveResult) => void,
) {
  if (
    !isSavedMatchResultCurrent(result, getLiveRevision()) ||
    (highestAppliedRevision.current !== null &&
      result.revision <= highestAppliedRevision.current)
  ) {
    return false;
  }

  apply(result);
  highestAppliedRevision.current = result.revision;
  return true;
}

export function matchDraftSaveWarningMessage(result: MatchDraftSaveResult) {
  return result.realtimeWarning === "broadcast-delayed"
    ? "점수는 저장됐지만 실시간 반영이 지연될 수 있습니다. 다른 기기는 새로고침하면 확인할 수 있습니다."
    : "";
}

export function applySavedMatchState(
  saved: MatchDraftSaveResult,
  target: SavedMatchStateTarget,
) {
  if ("draft" in saved) {
    target.replaceWithRemote(saved.draft);
    return;
  }

  target.clearRemoteDraft();
}

export function initialMatchRealtimeSnapshot(
  match: MatchTableMatch,
  roomCode: string,
  roomCompleted: boolean,
): MatchRealtimeSnapshot {
  return {
    draft:
      match.draft ??
      (match.sets.length > 0
        ? finalSetsDraft(match.id, roomCode, match.sets)
        : null),
    matchStatus: match.status,
    roomCompleted,
  };
}

export function applyMatchRealtimeChange(
  snapshot: MatchRealtimeSnapshot,
  change: RoomRealtimeChange,
  matchId: string,
  roomCode: string,
): MatchRealtimeSnapshot {
  if (change.kind === "room.completed") {
    return snapshot.roomCompleted
      ? snapshot
      : { ...snapshot, roomCompleted: true };
  }

  if (change.kind === "schedule.generated") {
    const match = change.matches.find((candidate) => candidate.id === matchId);
    return match
      ? {
          ...snapshot,
          draft: draftFromDocumentMatch(match, roomCode),
          matchStatus: match.status,
        }
      : snapshot;
  }

  if (change.kind !== "match.updated" || change.match.id !== matchId) {
    return snapshot;
  }

  return {
    ...snapshot,
    draft: draftFromDocumentMatch(change.match, roomCode),
    matchStatus: change.match.status,
  };
}

export function applyMatchRealtimeSnapshot(
  _current: MatchRealtimeSnapshot,
  incoming: RoomRealtimeSnapshot,
  matchId: string,
  roomCode: string,
): MatchRealtimeSnapshot | null {
  const match = incoming.matches.find((candidate) => candidate.id === matchId);
  if (!match) return null;

  return {
    draft: draftFromRealtimeMatch(match, roomCode),
    matchStatus: match.status,
    roomCompleted: incoming.room.phase === "completed",
  };
}

export function matchRealtimeSnapshotFromSaved(
  snapshot: MatchRealtimeSnapshot,
  saved: MatchDraftSaveResult,
): MatchRealtimeSnapshot {
  return {
    ...snapshot,
    draft: "draft" in saved ? saved.draft : null,
    matchStatus:
      saved.kind === "clear"
        ? "scheduled"
        : saved.kind === "draft"
          ? "in_progress"
          : "completed",
  };
}

function draftFromDocumentMatch(
  match: RoomDocumentMatch,
  roomCode: string,
): MatchDraft | null {
  if ("draft" in match) {
    return {
      activeSetIndex: match.draft.activeSetIndex,
      matchId: match.id,
      roomCode,
      sets: structuredClone(match.draft.sets),
      updatedAt: Date.parse(match.draft.updatedAt),
    };
  }

  return "sets" in match && match.sets.length > 0
    ? finalSetsDraft(match.id, roomCode, match.sets)
    : null;
}

function draftFromRealtimeMatch(
  match: RoomRealtimeSnapshot["matches"][number],
  roomCode: string,
): MatchDraft | null {
  if (match.status === "in_progress") {
    return {
      activeSetIndex: match.draft.activeSetIndex,
      matchId: match.id,
      roomCode,
      sets: structuredClone(match.draft.sets),
      updatedAt: match.draft.updatedAt,
    };
  }

  return match.status === "completed" || match.status === "corrected"
    ? finalSetsDraft(match.id, roomCode, match.sets)
    : null;
}

function finalSetsDraft(
  matchId: string,
  roomCode: string,
  sets: SetScore[],
): MatchDraft {
  return {
    activeSetIndex: Math.max(sets.length - 1, 0),
    matchId,
    roomCode,
    sets: structuredClone(sets),
  };
}
