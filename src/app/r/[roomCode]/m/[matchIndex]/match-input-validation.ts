import {
  countSets,
  isValidSetScore,
  type ScoringRule,
  type SetScore,
  winsRequiredForRule,
} from "../../../../../server/tournament.ts";

export function validateSetCompletion(set: SetScore, rule: ScoringRule) {
  if (set.playerAScore === set.playerBScore) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  const winner = Math.max(set.playerAScore, set.playerBScore);
  const loser = Math.min(set.playerAScore, set.playerBScore);

  if (winner < rule.targetPoints || winner - loser < rule.winBy) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (!isValidSetScore(set, rule)) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  return { ok: true, message: "" };
}

export function validateLocalSets(sets: SetScore[], rule: ScoringRule) {
  const winsRequired = winsRequiredForRule(rule);
  const counts = countSets(sets);
  const winnerSets = Math.max(counts.playerASets, counts.playerBSets);
  const loserSets = Math.min(counts.playerASets, counts.playerBSets);
  const invalidSet = sets
    .map((set) => validateSetCompletion(set, rule))
    .find((result) => !result.ok);

  if (invalidSet) {
    return invalidSet;
  }

  if (sets.length > rule.bestOfSets) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  if (winnerSets !== winsRequired || loserSets >= winsRequired) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  return { ok: true, message: "" };
}
