import type { MatchFormat, ScoringRule } from "./tournament-types.ts";

export function winsRequired(format: MatchFormat) {
  return winsRequiredForRule(scoringRuleForFormat(format));
}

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
  if (format === "FT1") {
    return 1;
  }

  if (format === "FT4") {
    return 7;
  }

  return format === "FT3" ? 5 : 3;
}
