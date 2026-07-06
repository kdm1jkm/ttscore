import { winsRequiredForRule } from "./tournament-rules.ts";
import type { ScoringRule, SetScore } from "./tournament-types.ts";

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

export function winningSetSide(set: SetScore) {
  if (set.playerAScore > set.playerBScore) {
    return "A";
  }

  if (set.playerBScore > set.playerAScore) {
    return "B";
  }

  return null;
}
