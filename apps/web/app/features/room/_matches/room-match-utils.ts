import { idIndexById, type WithId } from "@ttscore/domain/lib/id-index";
import { isFinalMatchStatus, type SetScore } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import type { MatchPlayers, MatchSnapshot } from "@ttscore/domain/room/types";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: DraftSetScore[];
  updatedAt?: number;
};

export type MatchDrafts = Record<string, MatchDraft>;

type MatchWithDraft = WithId & {
  draft: MatchDraft | null;
};

export type SnapshotWithMatchDrafts = {
  matches: MatchWithDraft[];
};

type MatchWithStatus = WithId & Pick<MatchSnapshot, "status">;

export type { MatchPlayers } from "@ttscore/domain/room/types";

export type MatchWithSets = MatchWithStatus &
  MatchPlayers & {
    remainingSets?: DraftSetScore[];
    draft: MatchDraft | null;
    sets: SetScore[];
  };

export type MatchTableMatch = MatchWithSets & {
  player_a_name: string;
  player_b_name: string;
  sequence_index: number;
};

export function matchOrderIndexById(matches: WithId[]) {
  return idIndexById(matches);
}

export { isFinalMatchStatus as isFinalMatch };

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
) {
  if (isFinalMatchStatus(match.status))
    return [...match.sets, ...(match.remainingSets ?? [])];
  return sourceDraftForMatch(match, matchDrafts)?.sets ?? match.sets;
}

export function sourceDraftForMatch(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
) {
  return isFinalMatchStatus(match.status)
    ? null
    : (matchDrafts[match.id] ?? match.draft);
}
