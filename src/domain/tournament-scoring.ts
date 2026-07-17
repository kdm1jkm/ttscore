import { winsRequiredForRule } from "./tournament-rules.ts";
import type {
  DetailedSetResult,
  ScoringRule,
  SetScore,
} from "./tournament-types.ts";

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
  if ("winner" in set) {
    return true;
  }
  if (set.playerAScore === set.playerBScore) {
    return false;
  }

  const winnerScore = Math.max(set.playerAScore, set.playerBScore);
  const loserScore = Math.min(set.playerAScore, set.playerBScore);

  return (
    isNormalSetWin({ loserScore, scoringRule, winnerScore }) ||
    isDeuceSetWin({ loserScore, scoringRule, winnerScore })
  );
}

function isNormalSetWin({
  loserScore,
  scoringRule,
  winnerScore,
}: {
  loserScore: number;
  scoringRule: ScoringRule;
  winnerScore: number;
}) {
  return (
    winnerScore === scoringRule.targetPoints &&
    winnerScore - loserScore >= scoringRule.winBy
  );
}

function isDeuceSetWin({
  loserScore,
  scoringRule,
  winnerScore,
}: {
  loserScore: number;
  scoringRule: ScoringRule;
  winnerScore: number;
}) {
  return (
    winnerScore === loserScore + scoringRule.winBy &&
    loserScore >= scoringRule.targetPoints - scoringRule.winBy + 1
  );
}

export function winningSetSide(set: SetScore) {
  if ("winner" in set) {
    return set.winner;
  }
  if (set.playerAScore > set.playerBScore) {
    return "A";
  }

  if (set.playerBScore > set.playerAScore) {
    return "B";
  }

  return null;
}

export function detailedPointDifference(set: DetailedSetResult) {
  return set.playerAScore - set.playerBScore;
}
