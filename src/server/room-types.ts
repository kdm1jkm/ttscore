import type {
  calculateStandings,
  MatchFormat,
  ScoringRule,
  SetScore,
} from "./tournament.ts";

export type RoomRow = {
  id: Uint8Array;
  code: string;
  name: string;
  match_format: MatchFormat;
  phase: "setup" | "league" | "completed";
  scoring_rule_json: string;
};

export type MemberRow = {
  id: string;
  room_id: Uint8Array;
  display_name: string;
  sort_order: number;
};

export type MatchRow = {
  id: string;
  room_id: Uint8Array;
  round_index: number;
  sequence_index: number;
  player_a_member_id: string;
  player_b_member_id: string;
  status: "scheduled" | "in_progress" | "completed" | "corrected";
  player_a_name: string;
  player_b_name: string;
};

export type MatchDraftSnapshot = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt: number;
};

type MatchSnapshot = MatchRow & {
  sets: SetScore[];
  draft: MatchDraftSnapshot | null;
};

export type RoomSnapshot = {
  room: {
    code: string;
    name: string;
    shareUrl: string;
    matchFormat: MatchFormat;
    phase: "setup" | "league" | "knockout" | "completed";
    scoringRule: ScoringRule;
    status: "setup" | "running" | "completed";
    isCompleted: boolean;
  };
  members: Array<{
    id: string;
    displayName: string;
  }>;
  matches: MatchSnapshot[];
  standings: ReturnType<typeof calculateStandings>;
};
