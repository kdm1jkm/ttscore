import { isRecord } from "../lib/type-guards.ts";
import type { MatchFormat, PointRule, ScoringRule } from "./types.ts";

const defaultPointRule = { targetPoints: 11, winBy: 2 } satisfies PointRule;

export function scoringRuleForFormat(
  format: MatchFormat,
  pointRule: PointRule = defaultPointRule,
): ScoringRule {
  return {
    ...pointRule,
    bestOfSets: bestOfSetsForFormat(format),
  };
}

export function winsRequiredForRule(rule: ScoringRule) {
  return Math.floor(rule.bestOfSets / 2) + 1;
}

export function isScoringRule(value: unknown): value is ScoringRule {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isPositiveInteger(value.targetPoints) &&
    isPositiveInteger(value.winBy) &&
    isPositiveInteger(value.bestOfSets) &&
    value.bestOfSets % 2 === 1
  );
}

export function bestOfSetsForFormat(format: MatchFormat) {
  return 2 * Number(format.slice(2)) - 1;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}
