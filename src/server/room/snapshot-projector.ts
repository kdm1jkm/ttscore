import { scoringRuleForFormat } from "../../domain/match/rules.ts";
import { calculateStandings } from "../../domain/match/standings.ts";
import type { RoomAccessMode } from "../../domain/room/access.ts";
import {
  type RoomDocument,
  roomOwnership,
  roomScheduleKind,
} from "../../domain/room/document.ts";
import { roomScoreState } from "../../domain/room/document-codec.ts";
import {
  parseRoomRealtimeSnapshot,
  type RoomRealtimeSnapshot,
} from "../../domain/room/events.ts";
import { standingInputsFromEffectiveMatches } from "../../domain/room/standings.ts";
import type {
  MatchSnapshot,
  MemberSnapshot,
  RoomShareUrls,
  RoomSnapshot,
} from "../../domain/room/types.ts";
import type { RoomRecord } from "./document-store.ts";

export type LoadedRoom = {
  access: RoomAccessMode;
  code: string;
  document: RoomDocument;
  realtimeKey: string;
  record: RoomRecord;
};

export function projectRoomSnapshot(
  input: LoadedRoom & { origin?: string; shareUrls?: RoomShareUrls },
): RoomSnapshot {
  const members: MemberSnapshot[] = input.document.members.map((member) => ({
    id: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
    ...(member.affiliation ? { affiliation: member.affiliation } : {}),
  }));
  const matches: MatchSnapshot[] = input.document.matches.map((match) => ({
    id: match.id,
    round_index: match.roundIndex,
    sequence_index: match.sequenceIndex,
    player_a_member_id: match.playerA.memberId,
    player_b_member_id: match.playerB.memberId,
    player_a_name: match.playerA.displayName,
    player_b_name: match.playerB.displayName,
    status: match.status,
    sets:
      match.status === "completed" || match.status === "corrected"
        ? match.sets
        : [],
    draft:
      match.status === "in_progress"
        ? {
            roomCode: input.code,
            matchId: match.id,
            activeSetIndex: match.draft.activeSetIndex,
            sets: match.draft.sets,
            updatedAt: Date.parse(match.draft.updatedAt),
          }
        : null,
  }));
  const room = input.document.room;
  const ownership = roomOwnership(input.document);
  const scoringRule = scoringRuleForFormat(room.matchFormat, room.pointRule);

  return {
    revision: input.record.revision,
    scoreState: roomScoreState(input.document),
    room: {
      access: input.access,
      code: input.code,
      name: room.name,
      realtimeKey: input.realtimeKey,
      archived: room.archived,
      shareUrl: `${(input.origin ?? "").replace(/\/+$/, "")}/r/${input.code}`,
      shareUrls: input.shareUrls,
      matchFormat: room.matchFormat,
      phase: room.phase,
      scoringRule,
      handicap: structuredClone(room.handicap),
      scoreMode: room.scoreMode,
      scheduleKind: roomScheduleKind(input.document),
      ...(ownership.ownershipMode === "competition_owned"
        ? {
            competition: {
              name: ownership.ownerCompetitionNameSnapshot,
              viewUrl: `${(input.origin ?? "").replace(/\/+$/, "")}/c/${ownership.ownerCompetitionViewCode}`,
            },
          }
        : {}),
    },
    members,
    matches,
    standings: calculateStandings(
      members.map((member) => member.id),
      standingInputsFromEffectiveMatches(matches, scoringRule),
    ),
  };
}

export function projectRoomRealtimeSnapshot(
  input: Pick<LoadedRoom, "document" | "realtimeKey" | "record">,
): RoomRealtimeSnapshot {
  const snapshot = projectRoomSnapshot({
    access: "view",
    code: input.realtimeKey,
    document: input.document,
    realtimeKey: input.realtimeKey,
    record: input.record,
  });
  const {
    access: _access,
    shareUrl: _shareUrl,
    shareUrls: _shareUrls,
    ...room
  } = snapshot.room;

  return parseRoomRealtimeSnapshot({ ...snapshot, room });
}
