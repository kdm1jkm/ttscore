import { isUnreachableSetScore } from "@ttscore/domain/match/scoring";
import { validSetWindow } from "@ttscore/domain/match/set-window";
import type {
  MatchStatus,
  ScoringRule,
  SetScore,
} from "@ttscore/domain/match/types";
import {
  type MatchDrafts,
  type MatchWithSets,
  sourceSetsForMatch,
} from "./room-match-utils.ts";
import { scorePairLabel } from "./set-score-label.ts";

export function matchDisplay(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  const projection = validSetWindow(
    sourceSetsForMatch(match, matchDrafts),
    scoringRule,
  );
  const status = projectedStatus(match, projection);
  return {
    isDone: projection.matchComplete,
    setDisplay: {
      setScore: matchSetScoreText(projection),
      sets: matchSetCards(projection.validSets, scoringRule),
      winner: projection.winner,
    },
    status,
  };
}

export function matchDisplayStatus(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
): MatchStatus {
  return projectedStatus(
    match,
    validSetWindow(sourceSetsForMatch(match, matchDrafts), scoringRule),
  );
}

function projectedStatus(
  match: MatchWithSets,
  projection: ReturnType<typeof validSetWindow>,
): MatchStatus {
  return projection.matchComplete && match.status === "corrected"
    ? "corrected"
    : projection.status;
}

// 진행 중으로 되돌아간 세트는 규칙상 나올 수 없는 점수로 저장될 수 있어 따로 표시한다.
function matchSetCards(sets: SetScore[], scoringRule: ScoringRule) {
  return sets.map((set, index) =>
    "playerAScore" in set && isUnreachableSetScore(set, scoringRule)
      ? { index, ...set, invalid: true }
      : { index, ...set },
  );
}

function matchSetScoreText({
  hasProgress,
  playerASets,
  playerBSets,
}: {
  hasProgress: boolean;
  playerASets: number;
  playerBSets: number;
}) {
  return playerASets + playerBSets > 0
    ? scorePairLabel({
        leftScore: playerASets,
        rightScore: playerBSets,
        separator: ":",
      })
    : hasProgress
      ? scorePairLabel({ leftScore: 0, rightScore: 0, separator: ":" })
      : "-";
}
