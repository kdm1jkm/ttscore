import {
  isRoomCompleted,
  parseHandicapSettings,
  parseScoringRule,
  roomStatus,
} from "./room-model.ts";
import { standingInputsFromMatches } from "./room-standings.ts";
import type {
  MatchSnapshot,
  MemberRow,
  MemberSnapshot,
  RoomRow,
  RoomSnapshot,
} from "./room-types.ts";
import { calculateStandings } from "./tournament.ts";

export function projectRoomSnapshot(input: {
  matches: MatchSnapshot[];
  members: Pick<MemberRow, "display_name" | "id" | "skill_level">[];
  origin?: string;
  room: RoomRow;
}): RoomSnapshot {
  const members = projectMembers(input.members);
  const scoringRule = parseScoringRule(input.room);
  const handicap = parseHandicapSettings(input.room);

  return {
    room: {
      code: input.room.code,
      name: input.room.name,
      shareUrl: roomShareUrl(input.origin ?? "", input.room.code),
      matchFormat: input.room.match_format,
      phase: input.room.phase,
      scoringRule,
      handicapEnabled: handicap.enabled,
      handicapFormula: handicap.formula,
      maxHandicap: handicap.maxHandicap,
      detailedScoreEnabled: input.room.detailed_score_enabled === 1,
      status: roomStatus(input.room),
      isCompleted: isRoomCompleted(input.room),
    },
    members,
    matches: input.matches,
    standings: calculateStandings(
      members.map((member) => member.id),
      standingInputsFromMatches(input.matches),
    ),
  };
}

function projectMembers(
  members: Pick<MemberRow, "display_name" | "id" | "skill_level">[],
): MemberSnapshot[] {
  return members.map((member) => ({
    id: member.id,
    displayName: member.display_name,
    skillLevel: member.skill_level,
  }));
}

function roomShareUrl(origin: string, roomCode: string) {
  return `${origin.replace(/\/+$/, "")}/r/${roomCode}`;
}
