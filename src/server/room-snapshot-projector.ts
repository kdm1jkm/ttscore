import type { RoomAccessMode } from "../domain/room-access.ts";
import type { RoomDocument } from "../domain/room-document.ts";
import { standingInputsFromEffectiveMatches } from "../domain/room-standings.ts";
import type {
  MatchSnapshot,
  MemberSnapshot,
  RoomShareUrls,
  RoomSnapshot,
} from "../domain/room-types.ts";
import { calculateStandings } from "../domain/tournament.ts";
import type { RoomRecord } from "./room-document-store.ts";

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
  }));
  const memberNames = new Map(
    input.document.members.map((member) => [member.id, member.displayName]),
  );
  const matches: MatchSnapshot[] = input.document.matches.map((match) => ({
    id: match.id,
    round_index: match.roundIndex,
    sequence_index: match.sequenceIndex,
    player_a_member_id: match.playerAMemberId,
    player_b_member_id: match.playerBMemberId,
    player_a_name: memberNames.get(match.playerAMemberId) ?? "",
    player_b_name: memberNames.get(match.playerBMemberId) ?? "",
    status: match.status,
    sets: match.sets,
    draft: match.draft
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

  return {
    revision: input.record.revision,
    room: {
      access: input.access,
      code: input.code,
      name: room.name,
      realtimeKey: input.realtimeKey,
      shareUrl: `${(input.origin ?? "").replace(/\/+$/, "")}/r/${input.code}`,
      shareUrls: input.shareUrls,
      matchFormat: room.matchFormat,
      phase: room.phase,
      scoringRule: room.scoringRule,
      handicapEnabled: room.handicap.enabled,
      handicapFormula: room.handicap.formula,
      maxHandicap: room.handicap.maxHandicap,
      detailedScoreEnabled: room.detailedScoreEnabled,
      status:
        room.phase === "setup"
          ? "setup"
          : room.phase === "league"
            ? "running"
            : "completed",
      isCompleted: room.phase === "completed",
    },
    members,
    matches,
    standings: calculateStandings(
      members.map((member) => member.id),
      standingInputsFromEffectiveMatches(matches, room.scoringRule),
    ),
  };
}
