import type { MatchStatus, SetScore } from "../../../server/tournament.ts";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

export type MatchWithId = {
  id: string;
};

export type MatchWithStatus = MatchWithId & {
  status: MatchStatus;
};

export type MatchWithSets = MatchWithStatus & {
  draft: MatchDraft | null;
  sets: SetScore[];
};

export function matchOrderIndex(
  snapshot: { matches: MatchWithId[] },
  match: MatchWithId,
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
  match: MatchWithSets,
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
