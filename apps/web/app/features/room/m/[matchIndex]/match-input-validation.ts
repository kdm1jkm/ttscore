import { winsRequiredForRule } from "@ttscore/domain/match/rules";
import { countSets, isValidSetScore } from "@ttscore/domain/match/scoring";
import type {
  DetailedSetResult,
  ScoringRule,
} from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";

const matchInputValidationMessages = {
  invalidScore: "잘못된 점수입니다.",
  incompleteSet: "세트가 끝나지 않았습니다.",
  ok: "",
} as const;

function validateSetCompletion(set: DraftSetScore, rule: ScoringRule) {
  if (!isCompleteSetScore(set)) {
    return { ok: false, message: matchInputValidationMessages.incompleteSet };
  }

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

function validateLocalSets(sets: DraftSetScore[], rule: ScoringRule) {
  const completeSets = sets.filter(isCompleteSetScore);
  const winsRequired = winsRequiredForRule(rule);
  const counts = countSets(completeSets);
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

  if (completeSets.length > rule.bestOfSets) {
    return { ok: false, message: matchInputValidationMessages.invalidScore };
  }

  if (winnerSets !== winsRequired || loserSets >= winsRequired) {
    return { ok: false, message: matchInputValidationMessages.incompleteSet };
  }

  return { ok: true, message: matchInputValidationMessages.ok };
}

function isCompleteSetScore(set: DraftSetScore): set is DetailedSetResult {
  return set.playerAScore !== undefined && set.playerBScore !== undefined;
}

export function matchInputGuidance({
  currentSet,
  sets,
  rule,
}: {
  currentSet: DraftSetScore;
  sets: DraftSetScore[];
  rule: ScoringRule;
}) {
  const validation = validateLocalSets(sets, rule);
  const currentSetCompletion = validateSetCompletion(currentSet, rule);
  const message =
    validation.ok || currentSetCompletion.ok
      ? ""
      : currentSetCompletion.message;

  // 끝나지 않은 세트는 진행 안내이고, 규칙에 맞지 않는 점수만 오류다.
  return {
    invalid: message === matchInputValidationMessages.invalidScore,
    message,
  };
}

function sortedScores(left: number, right: number) {
  return {
    loser: Math.min(left, right),
    winner: Math.max(left, right),
  };
}
