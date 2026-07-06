import type { RoomSnapshot } from "../../../../../server/rooms.ts";
import {
  emptySetScore,
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "../../../../../server/tournament.ts";
import { displayName, displayScore } from "./match-display-side.ts";

type Match = RoomSnapshot["matches"][number];

type SetDraft = SetScore & { key: string };

export function createEmptySetDraft(): SetDraft {
  return { ...emptySetScore(), key: "pending-set" };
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
