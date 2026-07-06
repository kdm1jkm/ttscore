import { getRoomByCode } from "./room-lookup.ts";
import { loadMatchSnapshots } from "./room-match-queries.ts";
import { loadRoomMembers } from "./room-members.ts";
import { isRoomCompleted, parseScoringRule, roomStatus } from "./room-model.ts";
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
  const members = loadRoomMembers(room);
  const matches = loadMatchSnapshots(room);
  const standings = snapshotStandings({ matches, members });
  return {
    room: snapshotRoomDetails({ origin, room, scoringRule }),
    members: snapshotMembers(members),
    matches,
    standings,
  } satisfies RoomSnapshot;
}

export function snapshotMembers(
  members: Pick<MemberRow, "display_name" | "id">[],
): MemberSnapshot[] {
  return members.map((candidate) => ({
    id: candidate.id,
    displayName: candidate.display_name,
  }));
}

function snapshotStandings({
  matches,
  members,
}: {
  matches: RoomSnapshot["matches"];
  members: Pick<MemberRow, "id">[];
}) {
  return calculateStandings(
    members.map((candidate) => candidate.id),
    standingInputsFromMatches(matches),
  );
}

export function snapshotRoomDetails({
  origin,
  room,
  scoringRule,
}: {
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
    status: roomStatus(room),
    isCompleted: isRoomCompleted(room),
  };
}

export function roomShareUrl(origin: string, roomCode: string) {
  return `${origin.replace(/\/+$/, "")}/r/${roomCode}`;
}
