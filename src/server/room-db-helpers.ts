import { getDb, getOne } from "./db.ts";
import { createUuidV7String } from "./ids.ts";
import { isParticipantSetupLocked, isRoomCompleted } from "./room-model.ts";
import type { RoomPhase, RoomRow } from "./room-types.ts";

type CountRow = { count: number };
type CurrentRoomStateRow = { phase: RoomPhase };

export function roomIdParam(room: RoomRow) {
  return Buffer.from(room.id);
}

export function roomMatchCount(room: RoomRow) {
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

  if (isRoomCompleted(room) || (current ? isRoomCompleted(current) : false)) {
    throw new Error("종료된 방은 더 이상 변경할 수 없습니다.");
  }
}

export function assertParticipantSetupOpen(room: RoomRow) {
  const current = getCurrentRoomState(room);

  if (
    isParticipantSetupLocked({ hasMatches: roomHasMatches(room), room }) ||
    (current
      ? isParticipantSetupLocked({ hasMatches: false, room: current })
      : false)
  ) {
    throw new Error("대진 생성 후에는 참가자 관리를 변경할 수 없습니다.");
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
    .prepare(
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
