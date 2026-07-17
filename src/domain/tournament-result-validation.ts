import {
  scoringRuleForFormat,
  winsRequiredForRule,
} from "./tournament-rules.ts";
import { countSets, isValidSetScore } from "./tournament-scoring.ts";
import type { MatchFormat, SetScore } from "./tournament-types.ts";

export function validateResult(
  format: MatchFormat,
  sets: SetScore[],
  scoringRule = scoringRuleForFormat(format),
) {
  const target = winsRequiredForRule(scoringRule);
  const counted = countSets(sets);
  const winnerSets = Math.max(counted.playerASets, counted.playerBSets);
  const loserSets = Math.min(counted.playerASets, counted.playerBSets);

  if (sets.length === 0) {
    return { ok: false, message: "At least one set score is required." };
  }

  if (
    sets.some(
      (set) => "playerAScore" in set && set.playerAScore === set.playerBScore,
    )
  ) {
    return { ok: false, message: "A set cannot end in a tie." };
  }

  for (const set of sets) {
    if (!isValidSetScore(set, scoringRule)) {
      return {
        ok: false,
        message: `A set must end at a valid ${scoringRule.targetPoints}-point score.`,
      };
    }
  }

  if (sets.length > scoringRule.bestOfSets) {
    return {
      ok: false,
      message: `Match cannot exceed ${scoringRule.bestOfSets} sets.`,
    };
  }

  if (winnerSets !== target || loserSets >= target) {
    return {
      ok: false,
      message: `Match must finish when a player wins ${target} sets.`,
    };
  }

  return { ok: true, message: "" };
}
