import type { RoomDocumentMatch } from "@/domain/room-document";
import type { RoomRealtimeEvent } from "@/domain/room-events";
import type { MatchStatus, SetScore } from "@/domain/tournament";
import type { MatchDraftSaveResult } from "@/server/rooms";
import type {
  MatchDraft,
  MatchTableMatch,
} from "../../_matches/room-match-utils";

export type SavedMatchStateTarget = {
  clearRemoteDraft: () => void;
  replaceWithRemote: (draft: MatchDraft) => void;
};

export type MatchRealtimeSnapshot = {
  draft: MatchDraft | null;
  matchStatus: MatchStatus;
  roomCompleted: boolean;
};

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

export function applyMatchRealtimeEvent(
  snapshot: MatchRealtimeSnapshot,
  event: RoomRealtimeEvent,
  matchId: string,
  roomCode = event.roomCode,
): MatchRealtimeSnapshot {
  if (event.change.kind === "room.completed") {
    return snapshot.roomCompleted
      ? snapshot
      : { ...snapshot, roomCompleted: true };
  }

  if (
    event.change.kind !== "match.updated" ||
    event.change.match.id !== matchId
  ) {
    return snapshot;
  }

  return {
    ...snapshot,
    draft: draftFromDocumentMatch(event.change.match, roomCode),
    matchStatus: event.change.match.status,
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
