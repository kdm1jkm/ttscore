import {
  completedSetPrefix,
  type ScoringRule,
  type SetScore,
} from "../server/tournament.ts";

export function currentProgressSetIndex(
  sets: SetScore[],
  scoringRule: ScoringRule,
) {
  const completedSets = completedSetPrefix(sets, scoringRule);

  return Math.min(completedSets.length, scoringRule.bestOfSets - 1);
}

export function currentProgressSet(sets: SetScore[], scoringRule: ScoringRule) {
  return sets[currentProgressSetIndex(sets, scoringRule)];
}
