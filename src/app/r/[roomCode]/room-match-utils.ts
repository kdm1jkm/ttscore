import type { MatchStatus, SetScore } from "../../../server/tournament.ts";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

export type MatchDrafts = Record<string, MatchDraft>;

type MatchWithId = {
  id: string;
};

type MatchWithDraft = MatchWithId & {
  draft: MatchDraft | null;
};

export type SnapshotWithMatchDrafts = {
  matches: MatchWithDraft[];
};

type MatchWithStatus = MatchWithId & {
  status: MatchStatus;
};

export type MatchWithSets = MatchWithStatus & {
  draft: MatchDraft | null;
  player_a_member_id: string;
  player_b_member_id: string;
  sets: SetScore[];
};

export type MatchTableMatch = MatchWithSets & {
  player_a_name: string;
  player_b_name: string;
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

export function winnerMemberIdForSide(
  match: MatchWithSets,
  winnerSide: "A" | "B" | null,
) {
  if (winnerSide === "A") {
    return match.player_a_member_id;
  }

  if (winnerSide === "B") {
    return match.player_b_member_id;
  }

  return null;
}

export function matchDraftsFromSnapshot(
  snapshot: SnapshotWithMatchDrafts,
): MatchDrafts {
  const drafts: MatchDrafts = {};

  for (const match of snapshot.matches) {
    if (match.draft) {
      drafts[match.id] = match.draft;
    }
  }

  return drafts;
}

export function sourceSetsForMatch(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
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
