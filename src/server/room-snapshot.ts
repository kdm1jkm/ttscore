import { getRoomByCode } from "./room-lookup.ts";
import { loadMatchSnapshots } from "./room-match-queries.ts";
import { loadRoomMembers } from "./room-members.ts";
import { isRoomCompleted, parseScoringRule, roomStatus } from "./room-model.ts";
import { standingInputsFromMatches } from "./room-standings.ts";
import type { RoomSnapshot } from "./room-types.ts";
import { calculateStandings } from "./tournament.ts";

export async function loadRoomSnapshot(roomCode: string, origin = "") {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const scoringRule = parseScoringRule(room);
  const members = loadRoomMembers(room);
  const matches = loadMatchSnapshots(room);
  const standings = calculateStandings(
    members.map((candidate) => candidate.id),
    standingInputsFromMatches(matches),
  );
  return {
    room: {
      code: room.code,
      name: room.name,
      shareUrl: roomShareUrl(origin, room.code),
      matchFormat: room.match_format,
      phase: room.phase,
      scoringRule,
      status: roomStatus(room),
      isCompleted: isRoomCompleted(room),
    },
    members: members.map((candidate) => ({
      id: candidate.id,
      displayName: candidate.display_name,
    })),
    matches,
    standings,
  } satisfies RoomSnapshot;
}

export function roomShareUrl(origin: string, roomCode: string) {
  return `${origin.replace(/\/+$/, "")}/r/${roomCode}`;
}
