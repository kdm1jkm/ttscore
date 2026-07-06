import type { MatchFormat, ScoringRule } from "./tournament-types.ts";

const bestOfSetsByFormat = {
  FT1: 1,
  FT2: 3,
  FT3: 5,
  FT4: 7,
} as const satisfies Record<MatchFormat, number>;

export function scoringRuleForFormat(format: MatchFormat): ScoringRule {
  return {
    targetPoints: 11,
    winBy: 2,
    bestOfSets: bestOfSetsForFormat(format),
  };
}

export function winsRequiredForRule(rule: ScoringRule) {
  return Math.floor(rule.bestOfSets / 2) + 1;
}

function bestOfSetsForFormat(format: MatchFormat) {
  return bestOfSetsByFormat[format];
}
