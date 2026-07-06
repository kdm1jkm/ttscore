import {
  countSets,
  isValidSetScore,
  type ScoringRule,
  type SetScore,
  winsRequiredForRule,
} from "../../../../../server/tournament.ts";

export const matchInputValidationMessages = {
  invalidScore: "잘못된 점수입니다.",
  incompleteSet: "세트가 끝나지 않았습니다.",
  ok: "",
} as const;

export function validateSetCompletion(set: SetScore, rule: ScoringRule) {
  if (set.playerAScore === set.playerBScore) {
    return { ok: false, message: matchInputValidationMessages.incompleteSet };
  }

  const { loser, winner } = sortedScores(set.playerAScore, set.playerBScore);

  if (winner < rule.targetPoints || winner - loser < rule.winBy) {
    return { ok: false, message: matchInputValidationMessages.incompleteSet };
  }

  if (!isValidSetScore(set, rule)) {
    return { ok: false, message: matchInputValidationMessages.invalidScore };
  }

  return { ok: true, message: matchInputValidationMessages.ok };
}

export function validateLocalSets(sets: SetScore[], rule: ScoringRule) {
  const winsRequired = winsRequiredForRule(rule);
  const counts = countSets(sets);
  const { loser: loserSets, winner: winnerSets } = sortedScores(
    counts.playerASets,
    counts.playerBSets,
  );
  const invalidSet = sets
    .map((set) => validateSetCompletion(set, rule))
    .find((result) => !result.ok);

  if (invalidSet) {
    return invalidSet;
  }

  if (sets.length > rule.bestOfSets) {
    return { ok: false, message: matchInputValidationMessages.invalidScore };
  }

  if (winnerSets !== winsRequired || loserSets >= winsRequired) {
    return { ok: false, message: matchInputValidationMessages.incompleteSet };
  }

  return { ok: true, message: matchInputValidationMessages.ok };
}

export function matchInputGuidance({
  currentSet,
  sets,
  rule,
}: {
  currentSet: SetScore;
  sets: SetScore[];
  rule: ScoringRule;
}) {
  const validation = validateLocalSets(sets, rule);
  const currentSetCompletion = validateSetCompletion(currentSet, rule);

  return validation.ok || currentSetCompletion.ok
    ? ""
    : currentSetCompletion.message;
}

function sortedScores(left: number, right: number) {
  return {
    loser: Math.min(left, right),
    winner: Math.max(left, right),
  };
}
