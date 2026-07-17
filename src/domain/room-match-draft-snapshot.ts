import type { DraftSetScore } from "./room-scoring.ts";
import { clampDraftIndex, parseDraftSetsJson } from "./room-scoring.ts";
import type { MatchDraftSnapshot } from "./room-types.ts";

type MatchDraftSnapshotInput = {
  activeSetIndex: number;
  matchId: string;
  roomCode: string;
  sets: DraftSetScore[];
  updatedAt: string;
};

export function createMatchDraftSnapshot(input: MatchDraftSnapshotInput) {
  return {
    roomCode: input.roomCode,
    matchId: input.matchId,
    activeSetIndex: input.activeSetIndex,
    sets: input.sets,
    updatedAt: Date.parse(input.updatedAt),
  } satisfies MatchDraftSnapshot;
}

export function createPersistedMatchDraftSnapshot(input: {
  activeSetIndex: number;
  matchId: string;
  roomCode: string;
  setsJson: string;
  updatedAt: string;
}) {
  const sets = parseDraftSetsJson(input.setsJson);

  if (!sets) {
    return null;
  }

  return createMatchDraftSnapshot({
    roomCode: input.roomCode,
    matchId: input.matchId,
    activeSetIndex: clampDraftIndex(input.activeSetIndex, sets.length),
    sets,
    updatedAt: input.updatedAt,
  });
}
