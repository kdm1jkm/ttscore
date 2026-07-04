export type MatchFormat = "FT1" | "FT2" | "FT3";
export type MatchStatus = "scheduled" | "in_progress" | "completed";
export type ResultPolicy = "latest" | "confirm";
export type TournamentMode = "round_robin";

export type ScoringRule = {
  targetPoints: number;
  winBy: number;
  bestOfSets: number;
};

export type SetScore = {
  playerAScore: number;
  playerBScore: number;
};

export type GeneratedMatch = {
  roundIndex: number;
  sequenceIndex: number;
  playerAId: string;
  playerBId: string;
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
