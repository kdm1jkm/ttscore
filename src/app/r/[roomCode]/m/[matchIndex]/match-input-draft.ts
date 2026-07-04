import type { RoomSnapshot } from "@/server/rooms";
import type { SetScore } from "@/server/tournament";

type Match = RoomSnapshot["matches"][number];

export type { SetScore };

export type SetDraft = SetScore & { key: string };

export type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

let setDraftCounter = 0;

export function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

export function initialMatchSets(match: Match, isFinal: boolean) {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets.length > 0
    ? match.sets
    : [{ playerAScore: 0, playerBScore: 0 }];
}

export function initialActiveSetIndex(match: Match, sets: SetScore[]) {
  return match.draft
    ? Math.min(match.draft.activeSetIndex, sets.length - 1)
    : 0;
}

export function setDraftsToScores(sets: SetDraft[]) {
  return sets.map((set) => ({
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
  }));
}

export function setsToText(sets: SetScore[]) {
  return sets
    .map((set) => `${set.playerAScore}-${set.playerBScore}`)
    .join("\n");
}
