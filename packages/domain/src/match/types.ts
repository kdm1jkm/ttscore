import type { ServeSide } from "./serve.ts";

export type { MatchFormat } from "./format.ts";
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

export type ScoringRule = Readonly<{
  targetPoints: number;
  winBy: number;
  bestOfSets: number;
}>;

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
