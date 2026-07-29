import type { ScoringRule } from "../../../../../domain/match/types.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";
import { displayName, displayScore } from "./match-display-side.ts";

export type MatchInputNames = {
  player_a_name: string;
  player_b_name: string;
};

function matchInputSetCards({
  scoringRule,
  sets,
  swapped,
}: {
  scoringRule: ScoringRule;
  sets: DraftSetScore[];
  swapped: boolean;
}) {
  return Array.from({ length: scoringRule.bestOfSets }, (_, index) => {
    const set = sets[index] ?? {};

    return {
      index,
      leftScore: displayScore(set, swapped, "left"),
      rightScore: displayScore(set, swapped, "right"),
    };
  });
}

export function matchInputDisplay({
  currentSet,
  match,
  scoringRule,
  sets,
  swapped,
}: {
  currentSet: DraftSetScore;
  match: MatchInputNames;
  scoringRule: ScoringRule;
  sets: DraftSetScore[];
  swapped: boolean;
}) {
  const sides = matchInputSides({ currentSet, match, swapped });

  return {
    ...sides,
    setCards: matchInputSetCards({ scoringRule, sets, swapped }),
  };
}

function matchInputSides({
  currentSet,
  match,
  swapped,
}: {
  currentSet: DraftSetScore;
  match: MatchInputNames;
  swapped: boolean;
}) {
  return {
    leftName: displayName(match, swapped, "left"),
    leftScore: displayScore(currentSet, swapped, "left"),
    rightName: displayName(match, swapped, "right"),
    rightScore: displayScore(currentSet, swapped, "right"),
  };
}
