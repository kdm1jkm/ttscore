import type { MatchFormat } from "../match/format.ts";
import type {
  MatchStatus,
  ScoringRule,
  SetScore,
  Standing,
} from "../match/types.ts";
import type { RoomAccessMode } from "./access.ts";
import type { RoomScheduleKind } from "./document.ts";
import type { ScoreState } from "./score-crdt.ts";
import type { DraftSetScore } from "./scoring.ts";

export type HandicapFormula = "1+1" | "2+1";

export type HandicapSettings =
  | {
      enabled: false;
    }
  | {
      enabled: true;
      formula: HandicapFormula;
      maxHandicap: number;
    };

export type ScoreMode = "detailed" | "winner_only";

export type RoomPhase = "setup" | "league" | "completed";

export type RoomRow = {
  id: Uint8Array;
  code: string;
  name: string;
  match_format: MatchFormat;
  phase: RoomPhase;
  scoring_rule_json: string;
  handicap_enabled: 0 | 1;
  handicap_formula: HandicapFormula;
  max_handicap: number;
  detailed_score_enabled: 0 | 1;
  schedule_kind?: RoomScheduleKind;
  ownership_mode?: "standalone" | "competition_owned";
  owner_competition_id?: string | null;
  owner_competition_view_code?: string | null;
  owner_competition_name_snapshot?: string | null;
};

export type MemberRow = {
  id: string;
  room_id: Uint8Array;
  display_name: string;
  skill_level: number;
  sort_order: number;
};

export type MatchRow = {
  id: string;
  room_id: Uint8Array;
  round_index: number;
  sequence_index: number;
  player_a_member_id: string;
  player_b_member_id: string;
  status: MatchStatus;
  player_a_name: string;
  player_b_name: string;
};

export type MatchPlayers = Pick<
  MatchRow,
  "player_a_member_id" | "player_b_member_id"
>;

export type MatchDraftSnapshot = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: DraftSetScore[];
  updatedAt: number;
};

export type MatchSnapshot = Omit<MatchRow, "room_id"> & {
  sets: SetScore[];
  draft: MatchDraftSnapshot | null;
};

export type MemberSnapshot = {
  id: string;
  displayName: string;
  skillLevel: number;
  affiliation?: string;
};

export type RoomShareUrls = {
  edit: string;
  view: string;
};

export type RoomSnapshot = {
  revision: number;
  scoreState: ScoreState;
  room: {
    access: RoomAccessMode;
    code: string;
    name: string;
    realtimeKey: string;
    archived: boolean;
    shareUrl: string;
    shareUrls?: RoomShareUrls;
    matchFormat: MatchFormat;
    phase: RoomPhase;
    scoringRule: ScoringRule;
    handicap: HandicapSettings;
    scoreMode: ScoreMode;
    scheduleKind?: RoomScheduleKind;
    competition?: {
      name: string;
      viewUrl: string;
    };
  };
  members: MemberSnapshot[];
  matches: MatchSnapshot[];
  standings: Standing[];
};
