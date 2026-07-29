import { winnerSideFromSets } from "../../../../domain/match/scoring.ts";
import { validSetWindow } from "../../../../domain/match/set-window.ts";
import type { ScoringRule, SetScore } from "../../../../domain/match/types.ts";
import { winnerMemberIdForSide } from "../../../../domain/room/standings.ts";
import {
  isFinalMatch,
  type MatchDraft,
  type MatchDrafts,
  type MatchWithSets,
  sourceDraftForMatch,
  sourceSetsForMatch,
} from "../_matches/room-match-utils.ts";
import { scorePairLabel } from "../_matches/set-score-label.ts";
import {
  countSetsForMember,
  opponentMemberIdFor,
  setScoresForMember,
} from "./room-matrix-aggregates.ts";

export type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

type MatrixCellDisplay = {
  accessibilityLabel: string;
  state: MatrixCellState;
  draft?: MatchDraft;
  displaySets: SetScore[];
  activeSet?: SetScore;
  activeSetText?: string;
  scoreText: string;
  rowSets: number;
  columnSets: number;
};

export function matrixCellDisplay({
  match,
  rowMemberId,
  matchDrafts,
  scoringRule,
}: {
  match: MatchWithSets;
  rowMemberId: string;
  matchDrafts: MatchDrafts;
  scoringRule: ScoringRule;
}): MatrixCellDisplay {
  const completed = isFinalMatch(match.status);
  const rawDraft = sourceDraftForMatch(match, matchDrafts);
  const setWindow = validSetWindow(
    sourceSetsForMatch(match, matchDrafts),
    scoringRule,
  );
  const displaySets = setWindow.completedSets;
  const winnerSide = winnerSideFromSets(displaySets, scoringRule);
  const winnerId = winnerMemberIdForSide(match, winnerSide);
  const effectivelyCompleted = completed || Boolean(winnerId);
  const activeSet = rawDraft ? setWindow.progressSet : undefined;
  const hasProgress = rawDraft ? setWindow.hasProgress : displaySets.length > 0;
  const draft = rawDraft && hasProgress ? rawDraft : undefined;
  const rowSets = countSetsForMember(match, rowMemberId, displaySets);
  const columnSets = countSetsForMember(
    match,
    opponentMemberIdFor(match, rowMemberId),
    displaySets,
  );
  const state = matrixCellState({
    columnSets,
    effectivelyCompleted,
    hasProgress,
    rowMemberId,
    rowSets,
    winnerId,
  });
  const scoreText = matrixCellScoreText({
    columnSets,
    draft,
    displaySets,
    rowSets,
  });

  return {
    accessibilityLabel: matrixCellAccessibilityLabel(state, scoreText),
    state,
    draft,
    displaySets,
    activeSet,
    activeSetText: activeSet
      ? matrixCellActiveSetText(match, rowMemberId, activeSet)
      : undefined,
    scoreText,
    rowSets,
    columnSets,
  };
}

function matrixCellAccessibilityLabel(
  state: MatrixCellState,
  scoreText: string,
) {
  const stateLabel = {
    "completed-loss": "패배",
    "completed-win": "승리",
    "in-progress": "진행 중",
    "not-played": "미실시",
  }[state];

  return scoreText === "-" ? stateLabel : `${stateLabel}, 세트 ${scoreText}`;
}

function matrixCellState({
  columnSets,
  effectivelyCompleted,
  hasProgress,
  rowMemberId,
  rowSets,
  winnerId,
}: {
  columnSets: number;
  effectivelyCompleted: boolean;
  hasProgress: boolean;
  rowMemberId: string;
  rowSets: number;
  winnerId: string | null;
}): MatrixCellState {
  if (!effectivelyCompleted) {
    return hasProgress ? "in-progress" : "not-played";
  }

  return winnerId === rowMemberId || (!winnerId && rowSets > columnSets)
    ? "completed-win"
    : "completed-loss";
}

function matrixCellScoreText({
  columnSets,
  draft,
  displaySets,
  rowSets,
}: {
  columnSets: number;
  draft?: MatchDraft;
  displaySets: SetScore[];
  rowSets: number;
}) {
  return hasMatrixCellScore(displaySets, draft)
    ? `${rowSets}:${columnSets}`
    : "-";
}

function hasMatrixCellScore(displaySets: SetScore[], draft?: MatchDraft) {
  return displaySets.length > 0 || Boolean(draft);
}

function matrixCellActiveSetText(
  match: MatchWithSets,
  rowMemberId: string,
  set: SetScore,
) {
  const { memberScore, opponentScore } = setScoresForMember(
    match,
    rowMemberId,
    set,
  );

  return scorePairLabel({
    leftScore: memberScore,
    rightScore: opponentScore,
    separator: "-",
  });
}
