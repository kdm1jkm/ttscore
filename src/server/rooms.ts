import { getDb, nowIso } from "./db.ts";
import { assertRoomIsOpen, logRoomEvent } from "./room-db-helpers.ts";
import type { RoomRow } from "./room-types.ts";

export { createRoom } from "./room-create.ts";
export { getRoomByCode } from "./room-lookup.ts";
export { saveMatchDraft } from "./room-match-drafts.ts";
export { addMember, deleteMember, moveMember } from "./room-members.ts";
export {
  confirmResult,
  correctResult,
  submitResult,
} from "./room-results.ts";
export { createKnockoutBracket, generateSchedule } from "./room-schedule.ts";
export { parseSetScores } from "./room-scoring.ts";
export { updateRoomSettings } from "./room-settings.ts";
export { loadRoomSnapshot } from "./room-snapshot.ts";
export type {
  MatchDraftSnapshot,
  MatchRow,
  MemberRow,
  RoomRow,
  RoomSnapshot,
  SubmissionRow,
} from "./room-types.ts";

export async function completeRoom(room: RoomRow) {
  assertRoomIsOpen(room);

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `UPDATE rooms
         SET phase = 'completed', status = 'completed', is_completed = 1, updated_at = ?
         WHERE code = ?`,
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "room.completed", { roomCode: room.code });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
