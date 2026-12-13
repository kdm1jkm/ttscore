import { validSetWindow } from "@ttscore/domain/match/set-window";
import type { ScoringRule, SetScore } from "@ttscore/domain/match/types";
import { winnerMemberIdForSide } from "@ttscore/domain/room/standings";
import {
  type MatchDrafts,
  type MatchWithSets,
  sourceSetsForMatch,
} from "../_matches/room-match-utils.ts";
import { scorePairLabel } from "../_matches/set-score-label.ts";
import { setScoresForMember } from "./room-matrix-aggregates.ts";

export type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

type MatrixCellDisplay = {
  accessibilityLabel: string;
  state: MatrixCellState;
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
  const setWindow = validSetWindow(
    sourceSetsForMatch(match, matchDrafts),
    scoringRule,
  );
  const displaySets = setWindow.completedSets;
  const winnerSide = setWindow.winner;
  const winnerId = winnerMemberIdForSide(match, winnerSide);
  const activeSet = setWindow.progressSet;
  const hasProgress = setWindow.hasProgress;
  const [rowSets, columnSets] =
    rowMemberId === match.player_a_member_id
      ? [setWindow.playerASets, setWindow.playerBSets]
      : [setWindow.playerBSets, setWindow.playerASets];
  const state: MatrixCellState = !winnerId
    ? hasProgress
      ? "in-progress"
      : "not-played"
    : winnerId === rowMemberId
      ? "completed-win"
      : "completed-loss";
  const scoreText = hasProgress ? `${rowSets}:${columnSets}` : "-";
  return {
    accessibilityLabel: matrixCellAccessibilityLabel(state, scoreText),
    state,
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
