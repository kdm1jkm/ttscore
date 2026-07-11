import {
  countSets,
  type MatchStatus,
  type ScoringRule,
  type SetScore,
  validSetWindow,
  winnerSideFromSets,
} from "../../../server/tournament.ts";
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
  return matchSetWindowDisplay(validSetWindow(sourceSets, scoringRule));
}

function matchSetWindowDisplay(setWindow: ReturnType<typeof validSetWindow>) {
  const completedSets = setWindow.completedSets;
  const setCounts = countSets(completedSets);

  return {
    setScore: matchSetScoreText({
      hasProgress: setWindow.hasProgress,
      playerASets: setCounts.playerASets,
      playerBSets: setCounts.playerBSets,
    }),
    sets: matchSetCards(setWindow.validSets),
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

function matchSetCards(sets: SetScore[]) {
  return sets.map((set, index) => ({
    index,
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
    ...(set.winner ? { winner: set.winner } : {}),
  }));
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
