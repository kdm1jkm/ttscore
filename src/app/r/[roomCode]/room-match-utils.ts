import { idIndexById, type WithId } from "../../../lib/id-index.ts";
import type { MatchPlayers, MatchRow } from "../../../server/room-types.ts";
import {
  isFinalMatchStatus,
  type SetScore,
} from "../../../server/tournament.ts";

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

export type MatchDrafts = Record<string, MatchDraft>;

export type MatchDraftClearPayload = {
  matchId?: string;
  roomCode?: string;
};

type MatchWithDraft = WithId & {
  draft: MatchDraft | null;
};

export type SnapshotWithMatchDrafts = {
  matches: MatchWithDraft[];
};

type MatchWithStatus = WithId & Pick<MatchRow, "status">;

export type { MatchPlayers } from "../../../server/room-types.ts";

export type MatchWithSets = MatchWithStatus &
  MatchPlayers & {
    draft: MatchDraft | null;
    sets: SetScore[];
  };

export type MatchTableMatch = MatchWithSets & {
  player_a_name: string;
  player_b_name: string;
  sequence_index: number;
};

export function matchOrderIndex(
  snapshot: { matches: WithId[] },
  match: WithId,
) {
  const index = snapshot.matches.findIndex(
    (candidate) => candidate.id === match.id,
  );

  return index >= 0 ? index + 1 : 1;
}

export function matchOrderIndexById(matches: WithId[]) {
  return idIndexById(matches);
}

export { isFinalMatchStatus as isFinalMatch };

export function winnerMemberIdForSide(
  match: MatchPlayers,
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

export function withMatchDraft(drafts: MatchDrafts, draft: MatchDraft) {
  return {
    ...drafts,
    [draft.matchId]: draft,
  };
}

export function withoutMatchDraft(drafts: MatchDrafts, matchId: string) {
  const next = { ...drafts };
  delete next[matchId];
  return next;
}

export function isRoomMatchDraft(draft: MatchDraft, roomCode: string) {
  return draft.roomCode === roomCode;
}

export function isRoomMatchDraftClear(
  payload: MatchDraftClearPayload,
  roomCode: string,
): payload is MatchDraftClearPayload & { matchId: string } {
  return payload.roomCode === roomCode && Boolean(payload.matchId);
}

export function isMatchDraftFor(
  draft: MatchDraft,
  {
    matchId,
    roomCode,
  }: {
    matchId: string;
    roomCode: string;
  },
) {
  return draft.matchId === matchId && isRoomMatchDraft(draft, roomCode);
}

export function isMatchDraftClearFor(
  payload: MatchDraftClearPayload,
  {
    matchId,
    roomCode,
  }: {
    matchId: string;
    roomCode: string;
  },
): payload is MatchDraftClearPayload & { matchId: string } {
  return (
    payload.matchId === matchId && isRoomMatchDraftClear(payload, roomCode)
  );
}

export function sourceSetsForMatch(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  { fallbackToMatchSets = true, preferEmptyDraft = true } = {},
) {
  if (isFinalMatchStatus(match.status)) {
    return match.sets;
  }

  const draftSets = sourceDraftForMatch(match, matchDrafts)?.sets;

  if (shouldUseDraftSets(draftSets, preferEmptyDraft)) {
    return draftSets;
  }

  return fallbackToMatchSets ? match.sets : [];
}

export function shouldUseDraftSets(
  draftSets: SetScore[] | undefined,
  preferEmptyDraft: boolean,
): draftSets is SetScore[] {
  return Boolean(draftSets && (preferEmptyDraft || draftSets.length > 0));
}

export function sourceDraftForMatch(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
) {
  return isFinalMatchStatus(match.status)
    ? null
    : (matchDrafts[match.id] ?? match.draft);
}
