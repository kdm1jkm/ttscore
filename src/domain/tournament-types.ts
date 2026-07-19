import type { ServeSide } from "./table-tennis-serve.ts";

export type { MatchFormat } from "../lib/match-format-values.ts";
export type MatchStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "corrected";

export function isFinalMatchStatus(status: MatchStatus) {
  return status === "completed" || status === "corrected";
}

export function nextFinalMatchStatus(
  status: MatchStatus,
): "completed" | "corrected" {
  return isFinalMatchStatus(status) ? "corrected" : "completed";
}

export type ScoringRule = {
  targetPoints: number;
  winBy: number;
  bestOfSets: number;
};

export type PointRule = Pick<ScoringRule, "targetPoints" | "winBy">;

export type DetailedSetResult = {
  initialServer?: ServeSide;
  playerAScore: number;
  playerBScore: number;
};

export type WinnerOnlySetResult = {
  winner: "A" | "B";
};

export type SetScore = DetailedSetResult | WinnerOnlySetResult;

export function isDetailedSetResult(set: SetScore): set is DetailedSetResult {
  return "playerAScore" in set;
}

export function isWinnerOnlySetResult(
  set: SetScore,
): set is WinnerOnlySetResult {
  return "winner" in set;
}

export type GeneratedMatch = {
  roundIndex: number;
  sequenceIndex: number;
  playerAId: string;
  playerBId: string;
};

export type RoundRobinVariant = {
  index: number;
  matches: GeneratedMatch[];
};

export type StandingInput = {
  playerAId: string;
  playerBId: string;
  winnerId: string | null;
  sets: SetScore[];
};

export type Standing = {
  memberId: string;
  played: number;
  wins: number;
  losses: number;
  setDiff: number;
  headToHeadWins?: number;
  pointDiff: number;
};
