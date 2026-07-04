import { getAll } from "./db.ts";
import { roomIdParam } from "./room-db-helpers.ts";
import { getRoomByCode } from "./room-lookup.ts";
import { loadMatchSnapshots } from "./room-match-queries.ts";
import { parseScoringRule } from "./room-model.ts";
import { standingInputsFromMatches } from "./room-standings.ts";
import type { MemberRow, RoomSnapshot } from "./room-types.ts";
import { calculateStandings } from "./tournament.ts";

export async function loadRoomSnapshot(roomCode: string, origin = "") {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const scoringRule = parseScoringRule(room);
  const members = getAll<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? ORDER BY sort_order ASC, id ASC",
    roomIdParam(room),
  );
  const matches = loadMatchSnapshots(room);
  const standings = calculateStandings(
    members.map((candidate) => candidate.id),
    standingInputsFromMatches(matches),
  );
  const snapshot = {
    room: {
      code: room.code,
      name: room.name,
      shareUrl: `${origin.replace(/\/+$/, "")}/r/${room.code}`,
      matchFormat: room.match_format,
      phase: room.phase,
      scoringRule,
      status:
        room.phase === "setup"
          ? "setup"
          : room.phase === "completed"
            ? "completed"
            : "running",
      isCompleted: room.phase === "completed",
    },
    members: members.map((candidate) => ({
      id: candidate.id,
      displayName: candidate.display_name,
    })),
    matches,
    standings,
  } satisfies RoomSnapshot;

  return JSON.parse(JSON.stringify(snapshot)) as RoomSnapshot;
}
