import {
  countSets,
  isUnreachableSetScore,
  winnerSideFromSets,
} from "@ttscore/domain/match/scoring";
import { validSetWindow } from "@ttscore/domain/match/set-window";
import type {
  MatchStatus,
  ScoringRule,
  SetScore,
} from "@ttscore/domain/match/types";
import {
  isFinalMatch,
  type MatchDrafts,
  type MatchWithSets,
  sourceDraftForMatch,
  sourceSetsForMatch,
} from "./room-match-utils.ts";
import { scorePairLabel } from "./set-score-label.ts";

export function matchDisplay(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  const status = matchDisplayStatus(match, matchDrafts, scoringRule);

  return {
    isDone: isFinalMatch(status),
    setDisplay: matchSetDisplay(match, matchDrafts, scoringRule),
    status,
  };
}

export function matchDisplayStatus(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
): MatchStatus {
  if (isFinalMatch(match.status)) {
    return match.status;
  }

  const draft = sourceDraftForMatch(match, matchDrafts);

  if (!draft) {
    return "scheduled";
  }

  return matchSetWindowStatus(
    validSetWindow(draft.sets, scoringRule),
    scoringRule,
  );
}

function matchSetDisplay(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  const sourceSets = sourceSetsForMatch(match, matchDrafts);
  return matchSetWindowDisplay(
    validSetWindow(sourceSets, scoringRule),
    scoringRule,
  );
}

function matchSetWindowDisplay(
  setWindow: ReturnType<typeof validSetWindow>,
  scoringRule: ScoringRule,
) {
  const completedSets = setWindow.completedSets;
  const setCounts = countSets(completedSets);
  const winner: "A" | "B" | null = winnerSideFromSets(
    completedSets,
    scoringRule,
  );

  return {
    setScore: matchSetScoreText({
      hasProgress: setWindow.hasProgress,
      playerASets: setCounts.playerASets,
      playerBSets: setCounts.playerBSets,
    }),
    sets: matchSetCards(setWindow.validSets, scoringRule),
    winner,
  };
}

function matchSetWindowStatus(
  setWindow: ReturnType<typeof validSetWindow>,
  scoringRule: ScoringRule,
): MatchStatus {
  if (winnerSideFromSets(setWindow.completedSets, scoringRule)) {
    return "completed";
  }

  return setWindow.hasProgress ? "in_progress" : "scheduled";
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
