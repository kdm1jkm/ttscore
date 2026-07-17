import { isRecord } from "../lib/type-guards.ts";
import type {
  MatchFormat,
  PointRule,
  ScoringRule,
} from "./tournament-types.ts";

const bestOfSetsByFormat = {
  FT1: 1,
  FT2: 3,
  FT3: 5,
  FT4: 7,
} as const satisfies Record<MatchFormat, number>;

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
  return bestOfSetsByFormat[format];
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}
