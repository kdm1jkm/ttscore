import {
  activeDraftSetIndex,
  clampDraftIndex,
} from "../../../../../server/room-scoring.ts";
import type { RoomSnapshot } from "../../../../../server/rooms.ts";
import {
  emptySetScore,
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "../../../../../server/tournament.ts";
import { displayName, displayScore } from "./match-display-side.ts";

type Match = RoomSnapshot["matches"][number];

export type SetDraft = SetScore & { key: string };

let setDraftCounter = 0;

export function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

export function createEmptySetDraft(): SetDraft {
  return { ...emptySetScore(), key: "pending-set" };
}

export function initialMatchSets(match: Match, isFinal: boolean) {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets.length > 0 ? match.sets : [emptySetScore()];
}

export function initialActiveSetIndex(
  sets: SetScore[],
  isFinal: boolean,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  if (isFinal) {
    return clampActiveSetIndex(sets.length - 1, scoringRule);
  }

  return activeDraftSetIndex(sets, scoringRule);
}

export function clampActiveSetIndex(
  value: unknown,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  return clampDraftIndex(value, scoringRule.bestOfSets);
}

export function matchInputDisplay({
  currentSet,
  match,
  scoringRule,
  sets,
  swapped,
}: {
  currentSet: SetScore;
  match: Match;
  scoringRule: ScoringRule;
  sets: SetScore[];
  swapped: boolean;
}) {
  return {
    leftName: displayName(match, swapped, "left"),
    leftScore: displayScore(currentSet, swapped, "left"),
    rightName: displayName(match, swapped, "right"),
    rightScore: displayScore(currentSet, swapped, "right"),
    setCards: paddedSetSlots(sets, scoringRule).map((set, index) => ({
      index,
      leftScore: displayScore(set, swapped, "left"),
      rightScore: displayScore(set, swapped, "right"),
    })),
  };
}
