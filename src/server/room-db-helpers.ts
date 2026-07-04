import { getDb, getOne, nowIso } from "./db.ts";
import { createOpaqueId } from "./ids.ts";
import type { MatchRow, RoomRow } from "./room-types.ts";

export function roomIdParam(room: RoomRow) {
  return Buffer.from(room.id);
}

export function assertRoomIsOpen(room: RoomRow) {
  const current = getCurrentRoomState(room);

  if (
    room.is_completed ||
    room.phase === "completed" ||
    current?.is_completed ||
    current?.phase === "completed"
  ) {
    throw new Error("종료된 방은 더 이상 변경할 수 없습니다.");
  }
}

export function assertParticipantSetupOpen(room: RoomRow) {
  const current = getCurrentRoomState(room);
  const matchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;

  if (
    isRoomStarted(room) ||
    (current ? isRoomStarted(current) : false) ||
    matchCount
  ) {
    throw new Error("대진 생성 후에는 참가자 관리를 변경할 수 없습니다.");
  }
}

export function logRoomEvent(room: RoomRow, type: string, payload: unknown) {
  getDb()
    .prepare(
      `INSERT INTO room_events (id, room_id, type, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      createOpaqueId(),
      roomIdParam(room),
      type,
      JSON.stringify(payload),
      nowIso(),
    );
}

export function insertScheduledMatch(
  room: RoomRow,
  match: {
    roundIndex: number;
    sequenceIndex: number;
    playerAId: string;
    playerBId: string;
    stage: MatchRow["stage"];
    groupLabel?: string | null;
    bracketRound?: number | null;
    bracketPosition?: number | null;
  },
) {
  const timestamp = nowIso();

  getDb()
    .prepare(
      `INSERT INTO matches (
        id, room_id, round_index, sequence_index, player_a_member_id,
        player_b_member_id, table_number, status, winner_member_id,
        confirmed_submission_id, stage, group_label, bracket_round,
        bracket_position, next_match_id, next_slot, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'scheduled', NULL, NULL, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
    )
    .run(
      createOpaqueId(),
      roomIdParam(room),
      match.roundIndex,
      match.sequenceIndex,
      match.playerAId,
      match.playerBId,
      match.stage,
      match.groupLabel ?? null,
      match.bracketRound ?? null,
      match.bracketPosition ?? null,
      timestamp,
      timestamp,
    );
}

export function insertBracketSeed(
  room: RoomRow,
  seed: { seedIndex: number; memberId: string; sourceLabel: string },
) {
  getDb()
    .prepare(
      `INSERT INTO bracket_seeds (
        id, room_id, seed_index, member_id, source_label, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      createOpaqueId(),
      roomIdParam(room),
      seed.seedIndex,
      seed.memberId,
      seed.sourceLabel,
      nowIso(),
    );
}

function getCurrentRoomState(room: RoomRow) {
  return getOne<{
    phase: RoomRow["phase"];
    status: RoomRow["status"];
    is_completed: number;
  }>("SELECT phase, status, is_completed FROM rooms WHERE code = ?", room.code);
}

function isRoomStarted(room: Pick<RoomRow, "phase" | "status">) {
  return room.phase !== "setup" || room.status !== "setup";
}
