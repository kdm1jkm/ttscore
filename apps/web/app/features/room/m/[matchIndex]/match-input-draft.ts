import { visibleSetCount } from "@ttscore/domain/match/set-window";
import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import { hasDraftSetInput } from "@ttscore/domain/room/scoring";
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
  return Array.from(
    { length: visibleSetCount(scoringRule.bestOfSets, sets.length) },
    (_, index) => {
      const set = sets[index] ?? {};

      const entered = hasDraftSetInput(set);
      return {
        index,
        leftScore: entered
          ? (displayScore(set, swapped, "left") ?? 0)
          : undefined,
        rightScore: entered
          ? (displayScore(set, swapped, "right") ?? 0)
          : undefined,
      };
    },
  );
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
    leftScore: displayScore(currentSet, swapped, "left") ?? 0,
    rightName: displayName(match, swapped, "right"),
    rightScore: displayScore(currentSet, swapped, "right") ?? 0,
  };
}
