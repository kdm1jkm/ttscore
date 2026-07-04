import { getAll, getDb, getOne, nowIso } from "./db.ts";
import {
  assertRoomIsOpen,
  insertScheduledMatch,
  roomIdParam,
} from "./room-db-helpers.ts";
import type { MemberRow, RoomRow } from "./room-types.ts";
import { generateRoundRobin } from "./tournament.ts";

export async function generateSchedule(
  room: RoomRow,
  input: { scheduleVariant?: number } = {},
) {
  assertRoomIsOpen(room);

  const existingMatchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;

  if (existingMatchCount) {
    throw new Error("이미 대진이 생성되었습니다.");
  }

  const members = getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ?
     ORDER BY sort_order ASC, created_at ASC, id ASC`,
    roomIdParam(room),
  );

  if (members.length < 2) {
    throw new Error("참가자가 2명 이상 필요합니다.");
  }

  const generated = generateRoundRobin(
    members.map((member) => member.id),
    input.scheduleVariant,
  );

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const match of generated) {
      insertScheduledMatch(room, {
        roundIndex: match.roundIndex,
        sequenceIndex: match.sequenceIndex,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
        stage: "league",
      });
    }

    getDb()
      .prepare(
        "UPDATE rooms SET status = 'running', phase = 'league', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
