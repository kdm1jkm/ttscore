import {
  scoringRuleForFormat,
  winsRequiredForRule,
} from "./tournament-rules.ts";
import type { MatchFormat, ScoringRule, SetScore } from "./tournament-types.ts";

export function countSets(sets: SetScore[]) {
  return sets.reduce(
    (acc, set) => {
      const winner = winningSetSide(set);

      if (winner === "A") {
        acc.playerASets += 1;
      } else if (winner === "B") {
        acc.playerBSets += 1;
      }

      return acc;
    },
    { playerASets: 0, playerBSets: 0 },
  );
}

export function winnerSideFromSets(sets: SetScore[], scoringRule: ScoringRule) {
  const counts = countSets(sets);
  const target = winsRequiredForRule(scoringRule);

  if (counts.playerASets >= target) {
    return "A";
  }

  if (counts.playerBSets >= target) {
    return "B";
  }

  return null;
}

export function isValidSetScore(set: SetScore, scoringRule: ScoringRule) {
  if (set.playerAScore === set.playerBScore) {
    return false;
  }

  const winnerScore = Math.max(set.playerAScore, set.playerBScore);
  const loserScore = Math.min(set.playerAScore, set.playerBScore);
  const normalWin =
    winnerScore === scoringRule.targetPoints &&
    winnerScore - loserScore >= scoringRule.winBy;
  const deuceWin =
    winnerScore === loserScore + scoringRule.winBy &&
    loserScore >= scoringRule.targetPoints - scoringRule.winBy + 1;

  return normalWin || deuceWin;
}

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

  if (sets.some((set) => set.playerAScore === set.playerBScore)) {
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

export function winningSetSide(set: SetScore) {
  if (set.playerAScore > set.playerBScore) {
    return "A";
  }

  if (set.playerBScore > set.playerAScore) {
    return "B";
  }

  return null;
}
