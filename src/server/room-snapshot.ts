import { getRoomByCode } from "./room-lookup.ts";
import { loadMatchSnapshots } from "./room-match-queries.ts";
import { loadRoomMembers } from "./room-members.ts";
import {
  isRoomCompleted,
  parseHandicapSettings,
  parseScoringRule,
  roomStatus,
} from "./room-model.ts";
import { standingInputsFromMatches } from "./room-standings.ts";
import type {
  MemberRow,
  MemberSnapshot,
  RoomRow,
  RoomSnapshot,
} from "./room-types.ts";
import { calculateStandings, type ScoringRule } from "./tournament.ts";

export async function loadRoomSnapshot(roomCode: string, origin = "") {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const scoringRule = parseScoringRule(room);
  const handicap = parseHandicapSettings(room);
  const members = loadRoomMembers(room);
  const matches = loadMatchSnapshots(room);
  const memberSnapshots = snapshotMembers(members);
  const standings = snapshotStandings({ matches, members: memberSnapshots });
  return {
    room: snapshotRoomDetails({ handicap, origin, room, scoringRule }),
    members: memberSnapshots,
    matches,
    standings,
  } satisfies RoomSnapshot;
}

function snapshotMembers(
  members: Pick<MemberRow, "display_name" | "id" | "skill_level">[],
): MemberSnapshot[] {
  return members.map((candidate) => ({
    id: candidate.id,
    displayName: candidate.display_name,
    skillLevel: candidate.skill_level,
  }));
}

function snapshotStandings({
  matches,
  members,
}: {
  matches: RoomSnapshot["matches"];
  members: MemberSnapshot[];
}) {
  return calculateStandings(
    members.map((candidate) => candidate.id),
    standingInputsFromMatches(matches),
  );
}

function snapshotRoomDetails({
  origin,
  room,
  scoringRule,
  handicap,
}: {
  handicap: ReturnType<typeof parseHandicapSettings>;
  origin: string;
  room: RoomRow;
  scoringRule: ScoringRule;
}) {
  return {
    code: room.code,
    name: room.name,
    shareUrl: roomShareUrl(origin, room.code),
    matchFormat: room.match_format,
    phase: room.phase,
    scoringRule,
    handicapEnabled: handicap.enabled,
    handicapFormula: handicap.formula,
    maxHandicap: handicap.maxHandicap,
    status: roomStatus(room),
    isCompleted: isRoomCompleted(room),
  };
}

function roomShareUrl(origin: string, roomCode: string) {
  return `${origin.replace(/\/+$/, "")}/r/${roomCode}`;
}
