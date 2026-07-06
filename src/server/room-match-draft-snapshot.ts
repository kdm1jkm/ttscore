import type { MatchDraftSnapshot } from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

type MatchDraftSnapshotInput = {
  activeSetIndex: number;
  matchId: string;
  roomCode: string;
  sets: SetScore[];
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
