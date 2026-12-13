import {
  isUnreachableSetScore,
  isValidSetScore,
} from "@ttscore/domain/match/scoring";
import {
  detailedResult,
  detailedSnapshot,
  validSetWindow,
} from "@ttscore/domain/match/set-window";
import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";

export function matchInputGuidance({
  currentSet,
  sets,
  rule,
}: {
  currentSet: DraftSetScore;
  sets: DraftSetScore[];
  rule: ScoringRule;
}) {
  const score = detailedResult(detailedSnapshot([currentSet]).sets[0]);
  const invalid = isUnreachableSetScore(score, rule);
  const complete =
    isValidSetScore(score, rule) || validSetWindow(sets, rule).matchComplete;
  return {
    invalid,
    message: invalid
      ? "잘못된 점수입니다."
      : complete
        ? ""
        : "세트가 끝나지 않았습니다.",
  };
}
