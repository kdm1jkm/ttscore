import type {
  calculateStandings,
  MatchFormat,
  ResultPolicy,
  ScoringRule,
  SetScore,
  TournamentMode,
} from "./tournament.ts";

export type RoomRow = {
  id: Uint8Array;
  code: string;
  name: string;
  max_players: number | null;
  allow_guests: number;
  auto_approve: number;
  match_format: MatchFormat;
  result_policy: ResultPolicy;
  tournament_mode: TournamentMode;
  phase: "setup" | "league" | "knockout" | "completed";
  scoring_rule_json: string;
  group_count: number;
  knockout_qualifiers_per_group: number;
  table_count: number;
  table_numbers_json: string;
  status: "setup" | "running" | "completed";
  is_completed: number;
  created_at: string;
  updated_at: string;
};

export type MemberRow = {
  id: string;
  room_id: Uint8Array;
  display_name: string;
  group_label: string | null;
  group_seed: number | null;
  sort_order: number;
  created_at: string;
};

export type MatchRow = {
  id: string;
  room_id: Uint8Array;
  round_index: number;
  sequence_index: number;
  player_a_member_id: string;
  player_b_member_id: string;
  table_number: string | null;
  status: "scheduled" | "in_progress" | "completed" | "corrected";
  stage: "league" | "group" | "knockout";
  group_label: string | null;
  bracket_round: number | null;
  bracket_position: number | null;
  next_match_id: string | null;
  next_slot: "A" | "B" | null;
  winner_member_id: string | null;
  confirmed_submission_id: string | null;
  created_at: string;
  updated_at: string;
  player_a_name: string;
  player_b_name: string;
};

export type SubmissionRow = {
  id: string;
  match_id: string;
  submitted_by_member_id: string;
  player_a_sets: number;
  player_b_sets: number;
  sets_json: string;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
  submitter_name: string;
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
  submissions: SubmissionRow[];
  draft: MatchDraftSnapshot | null;
};

export type RoomSnapshot = {
  room: {
    code: string;
    name: string;
    shareUrl: string;
    maxPlayers: number | null;
    allowGuests: boolean;
    autoApprove: boolean;
    matchFormat: MatchFormat;
    resultPolicy: ResultPolicy;
    tournamentMode: TournamentMode;
    phase: "setup" | "league" | "knockout" | "completed";
    scoringRule: ScoringRule;
    groupCount: number;
    knockoutQualifiersPerGroup: number;
    status: "setup" | "running" | "completed";
    isCompleted: boolean;
  };
  members: Array<{
    id: string;
    displayName: string;
    groupLabel: string | null;
    groupSeed: number | null;
  }>;
  matches: MatchSnapshot[];
  standings: ReturnType<typeof calculateStandings>;
  groups: Array<{
    label: string;
    members: Array<{
      id: string;
      displayName: string;
    }>;
    standings: ReturnType<typeof calculateStandings>;
  }>;
  bracket: {
    seeds: Array<{
      seedIndex: number;
      memberId: string | null;
      displayName: string | null;
      sourceLabel: string | null;
    }>;
    matches: MatchSnapshot[];
  };
};
