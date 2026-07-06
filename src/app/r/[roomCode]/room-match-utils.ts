import type { RoomSnapshot } from "../../../server/rooms.ts";
import type { MatchStatus, SetScore } from "../../../server/tournament.ts";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

export function matchOrderIndex(
  snapshot: RoomSnapshot,
  match: RoomSnapshot["matches"][number],
) {
  const index = snapshot.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );

  return index >= 0 ? index + 1 : 1;
}

export function isFinalMatch(status: MatchStatus) {
  return status === "completed" || status === "corrected";
}

export function sourceSetsForMatch(
  match: RoomSnapshot["matches"][number],
  matchDrafts: Record<string, MatchDraft>,
  { fallbackToMatchSets = true, preferEmptyDraft = true } = {},
) {
  if (isFinalMatch(match.status)) {
    return match.sets;
  }

  const draftSets = (matchDrafts[match.id] ?? match.draft)?.sets;

  if (draftSets && (preferEmptyDraft || draftSets.length > 0)) {
    return draftSets;
  }

  return fallbackToMatchSets ? match.sets : [];
}
