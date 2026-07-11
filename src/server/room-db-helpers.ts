import { getDb, getOne } from "./db.ts";
import { createUuidV7String } from "./ids.ts";
import { roomMessages } from "./room-messages.ts";
import {
  isParticipantSetupClosedForChanges,
  isRoomClosedForChanges,
} from "./room-model.ts";
import type { RoomPhase, RoomRow } from "./room-types.ts";

type CountRow = { count: number };
type CurrentRoomStateRow = { phase: RoomPhase };

export function roomIdParam(room: RoomRow) {
  return Buffer.from(room.id);
}

function roomMatchCount(room: RoomRow) {
  return (
    getOne<CountRow>(
      "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
      roomIdParam(room),
    )?.count ?? 0
  );
}

export function roomHasMatches(room: RoomRow) {
  return roomMatchCount(room) > 0;
}

export function assertRoomIsOpen(room: RoomRow) {
  const current = getCurrentRoomState(room);

  if (isRoomClosedForChanges(room, current)) {
    throw new Error(roomMessages.roomClosed);
  }
}

export function assertParticipantSetupOpen(room: RoomRow) {
  const current = getCurrentRoomState(room);

  if (
    isParticipantSetupClosedForChanges({
      current,
      hasMatches: roomHasMatches(room),
      room,
    })
  ) {
    throw new Error(roomMessages.participantSetupClosed);
  }
}

export function insertScheduledMatch(
  room: RoomRow,
  match: {
    roundIndex: number;
    sequenceIndex: number;
    playerAId: string;
    playerBId: string;
  },
) {
  getDb()
    .$client.prepare(
      `INSERT INTO matches (
        id, room_id, round_index, sequence_index, player_a_member_id,
        player_b_member_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, 'scheduled')`,
    )
    .run(
      createUuidV7String(),
      roomIdParam(room),
      match.roundIndex,
      match.sequenceIndex,
      match.playerAId,
      match.playerBId,
    );
}

function getCurrentRoomState(room: RoomRow) {
  return getOne<CurrentRoomStateRow>(
    "SELECT phase FROM rooms WHERE id = ?",
    roomIdParam(room),
  );
}
