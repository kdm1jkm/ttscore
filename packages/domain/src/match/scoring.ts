import { winsRequiredForRule } from "./rules.ts";
import type { DetailedSetResult, ScoringRule, SetScore } from "./types.ts";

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
  if (loserScore < 0) {
    return false;
  }

  return (
    isNormalSetWin({ loserScore, scoringRule, winnerScore }) ||
    isDeuceSetWin({ loserScore, scoringRule, winnerScore })
  );
}

/**
 * 경기 중에는 나올 수 없는 점수인지 판정한다(예: 11점제의 11-15, 13-0).
 * 승패가 갈릴 만큼 점수가 났는데 규칙상 끝난 세트가 아니면 도달할 수 없는 점수다.
 * 아직 끝나지 않은 점수(8-3, 11-11)는 해당하지 않는다.
 */
export function isUnreachableSetScore(
  set: { playerAScore?: number; playerBScore?: number },
  scoringRule: ScoringRule,
) {
  if (set.playerAScore === undefined || set.playerBScore === undefined) {
    return false;
  }
  const winnerScore = Math.max(set.playerAScore, set.playerBScore);
  const loserScore = Math.min(set.playerAScore, set.playerBScore);
  if (loserScore < 0) {
    return true;
  }

  return (
    winnerScore >= scoringRule.targetPoints &&
    (scoringRule.winBy === 1 ||
      winnerScore - loserScore >= scoringRule.winBy) &&
    !isValidSetScore(
      { playerAScore: set.playerAScore, playerBScore: set.playerBScore },
      scoringRule,
    )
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
    scoringRule.winBy > 1 &&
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
