import { calculateStandings } from "../match/standings.ts";
import type { SetScore } from "../match/types.ts";
import type { RoomAccessMode } from "./access.ts";
import { effectiveScoringRule } from "./commands.ts";
import type { RoomDocument } from "./document.ts";
import {
  committedSetsOf,
  type LiveMatchState,
  liveMatchState,
  matchStartingScore,
  projectLiveSets,
  withServeOffset,
} from "./live-score.ts";
import { type DraftSetScore, validDraftSetWindow } from "./scoring.ts";
import { standingInputsFromEffectiveMatches } from "./standings.ts";
import type {
  MatchSnapshot,
  MemberSnapshot,
  RoomShareUrls,
  RoomSnapshot,
  RoomState,
} from "./types.ts";

export type RoomLiveInput =
  | Record<string, LiveMatchState>
  | ReadonlyArray<LiveMatchState & { matchId: string }>;

export type ProjectRoomStateInput = {
  roomId: string;
  revision: number;
  document: RoomDocument;
  live?: RoomLiveInput;
};

/**
 * 모든 연결에 공통인 공개 room 상태를 만든다. 접근 코드·공유 URL은 포함하지 않는다.
 * 편집용 draft는 원본이며, 진행 여부는 집계본을 기준으로 한다.
 */
export function projectRoomState(input: ProjectRoomStateInput): RoomState {
  const { document } = input;
  const rule = effectiveScoringRule(document);
  const liveById = liveRecord(input.live);
  const live: Record<string, LiveMatchState> = {};

  const members: MemberSnapshot[] = document.members.map((member) => ({
    id: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
    ...(member.affiliation ? { affiliation: member.affiliation } : {}),
  }));

  const matches: MatchSnapshot[] = document.matches.map((match) => {
    const identity = {
      id: match.id,
      round_index: match.roundIndex,
      sequence_index: match.sequenceIndex,
      player_a_member_id: match.playerA.memberId,
      player_b_member_id: match.playerB.memberId,
      player_a_name: match.playerA.displayName,
      player_b_name: match.playerB.displayName,
    };
    if (match.status === "completed" || match.status === "corrected") {
      return {
        ...identity,
        status: match.status,
        sets: withServeOffset<SetScore>(match.sets),
        ...(match.remainingSets
          ? { remainingSets: structuredClone(match.remainingSets) }
          : {}),
        draft: null,
      };
    }
    const matchLive =
      document.room.scoreMode === "detailed"
        ? liveById.get(match.id)
        : undefined;
    if (matchLive) live[match.id] = matchLive;
    const draft = match.status === "in_progress" ? match.draft : undefined;
    if (matchLive || draft) {
      const sets = matchLive
        ? projectLiveSets(
            committedSetsOf(match, rule),
            matchLive,
            matchStartingScore(document, match),
          )
        : withServeOffset((draft?.sets ?? []) as DraftSetScore[]);
      const projection = validDraftSetWindow(sets, rule);
      // 확정 전에는 원본을 draft로 유지한다. 서브나 미래 세트만 있어도 진행으로 분류하지 않는다.
      return {
        ...identity,
        status: projection.hasProgress ? "in_progress" : "scheduled",
        sets: [],
        draft: {
          roomCode: input.roomId,
          matchId: match.id,
          activeSetIndex: projection.currentSetIndex,
          sets,
          updatedAt: draft ? Date.parse(draft.updatedAt) : 0,
        },
      };
    }
    return { ...identity, status: "scheduled", sets: [], draft: null };
  });

  const ownership = document.ownership;
  return {
    revision: input.revision,
    room: {
      id: input.roomId,
      name: document.room.name,
      matchFormat: document.room.matchFormat,
      phase: document.room.phase,
      scoringRule: rule,
      handicap: structuredClone(document.room.handicap),
      scoreMode: document.room.scoreMode,
      scheduleKind: document.scheduleKind,
      ...(ownership.ownershipMode === "competition_owned"
        ? {
            competition: {
              name: ownership.ownerCompetitionNameSnapshot,
              viewUrl: `/c/${ownership.ownerCompetitionViewCode}`,
            },
          }
        : {}),
    },
    members,
    matches,
    standings: calculateStandings(
      members.map((member) => member.id),
      standingInputsFromEffectiveMatches(matches, rule),
    ),
    live,
  };
}

/** 접근 권한별 bootstrap 응답을 만든다. 편집 권한일 때만 shareUrls를 포함한다. */
export function projectRoomSnapshot(
  input: ProjectRoomStateInput & {
    access: RoomAccessMode;
    code: string;
    origin?: string;
    shareUrls?: RoomShareUrls;
  },
): RoomSnapshot {
  const state = projectRoomState(input);
  const origin = (input.origin ?? "").replace(/\/+$/, "");
  return {
    ...state,
    room: {
      ...state.room,
      access: input.access,
      code: input.code,
      realtimeKey: input.roomId,
      shareUrl: `${origin}/r/${input.code}`,
      ...(input.access === "edit" && input.shareUrls
        ? { shareUrls: { ...input.shareUrls } }
        : {}),
    },
  };
}

function liveRecord(live: RoomLiveInput | undefined) {
  const entries: Array<[string, LiveMatchState]> = !live
    ? []
    : Array.isArray(live)
      ? live.map((entry) => [entry.matchId, entry])
      : Object.entries(live as Record<string, LiveMatchState>);
  return new Map(
    entries.map(([matchId, entry]) => [matchId, liveMatchState(entry)]),
  );
}
