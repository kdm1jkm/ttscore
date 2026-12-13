import type { MatchStatus, SetScore } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
export type MatchDraftSaveResult = {
  revision: number;
  realtimeWarning?: "broadcast-delayed";
  matchId: string;
  kind: "draft" | "final" | "clear";
  draft?: MatchDraft;
};

import type {
  MatchDraft,
  MatchTableMatch,
} from "../../_matches/room-match-utils";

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

export function initialMatchRealtimeSnapshot(
  match: MatchTableMatch,
  roomCode: string,
  roomCompleted: boolean,
): MatchRealtimeSnapshot {
  return {
    draft:
      match.draft ??
      (match.sets.length > 0
        ? finalSetsDraft(match.id, roomCode, match.sets, match.remainingSets)
        : null),
    matchStatus: match.status,
    roomCompleted,
  };
}

function finalSetsDraft(
  matchId: string,
  roomCode: string,
  sets: SetScore[],
  remainingSets: DraftSetScore[] = [],
): MatchDraft {
  return {
    activeSetIndex: Math.max(sets.length - 1, 0),
    matchId,
    roomCode,
    sets: structuredClone([...sets, ...remainingSets]),
  };
}
