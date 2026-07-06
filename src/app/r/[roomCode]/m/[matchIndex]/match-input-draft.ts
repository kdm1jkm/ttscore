import {
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "../../../../../server/tournament.ts";
import { displayName, displayScore } from "./match-display-side.ts";

export type MatchInputNames = {
  player_a_name: string;
  player_b_name: string;
};

export function matchInputSetCards({
  scoringRule,
  sets,
  swapped,
}: {
  scoringRule: ScoringRule;
  sets: SetScore[];
  swapped: boolean;
}) {
  return paddedSetSlots(sets, scoringRule).map((set, index) => ({
    index,
    leftScore: displayScore(set, swapped, "left"),
    rightScore: displayScore(set, swapped, "right"),
  }));
}

export function matchInputDisplay({
  currentSet,
  match,
  scoringRule,
  sets,
  swapped,
}: {
  currentSet: SetScore;
  match: MatchInputNames;
  scoringRule: ScoringRule;
  sets: SetScore[];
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
  currentSet: SetScore;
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
