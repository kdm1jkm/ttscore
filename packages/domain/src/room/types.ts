import type { MatchFormat } from "../match/format.ts";
import type {
  MatchStatus,
  ScoringRule,
  SetScore,
  Standing,
} from "../match/types.ts";
import type { RoomAccessMode } from "./access.ts";
import type { RoomScheduleKind } from "./document.ts";
import type { LiveMatchState } from "./live-score.ts";
import type { DraftSetScore } from "./scoring.ts";

export type HandicapFormula = `${number}+1`;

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

export type MatchPlayers = {
  player_a_member_id: string;
  player_b_member_id: string;
};

export type MatchDraftSnapshot = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: DraftSetScore[];
  updatedAt: number;
};

export type MatchSnapshot = MatchPlayers & {
  id: string;
  round_index: number;
  sequence_index: number;
  status: MatchStatus;
  player_a_name: string;
  player_b_name: string;
  sets: SetScore[];
  /** 승리 뒤에 입력된 세트. 집계에는 사용하지 않는다. */
  remainingSets?: DraftSetScore[];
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

export type RoomCompetitionLink = {
  name: string;
  viewUrl: string;
};

/** 공개 room 상태의 방 정보. 접근 코드와 공유 URL을 포함하지 않는다. */
export type RoomStateRoom = {
  id: string;
  name: string;
  matchFormat: MatchFormat;
  phase: RoomPhase;
  scoringRule: ScoringRule;
  handicap: HandicapSettings;
  scoreMode: ScoreMode;
  scheduleKind: RoomScheduleKind;
  competition?: RoomCompetitionLink;
};

/** 모든 연결이 공유하는 room 상태(keyframe 본문). */
export type RoomState = {
  revision: number;
  room: RoomStateRoom;
  members: MemberSnapshot[];
  matches: MatchSnapshot[];
  standings: Standing[];
  live: Record<string, LiveMatchState>;
};

/** 접근 권한별 bootstrap 응답. RoomState에 접근 정보를 더한다. */
export type RoomSnapshot = Omit<RoomState, "room"> & {
  room: RoomStateRoom & {
    access: RoomAccessMode;
    code: string;
    realtimeKey: string;
    shareUrl: string;
    shareUrls?: RoomShareUrls;
  };
};
