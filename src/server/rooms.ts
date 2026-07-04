import { getDb } from "./db.ts";
import { assertRoomIsOpen, roomIdParam } from "./room-db-helpers.ts";
import type { RoomRow } from "./room-types.ts";

export { createRoom } from "./room-create.ts";
export { getRoomByCode } from "./room-lookup.ts";
export { saveMatchDraft } from "./room-match-drafts.ts";
export {
  addMember,
  deleteMember,
  moveMember,
  shuffleMembers,
} from "./room-members.ts";
export { correctResult, submitResult } from "./room-results.ts";
export { generateSchedule } from "./room-schedule.ts";
export { parseSetScores } from "./room-scoring.ts";
export { updateRoomSettings } from "./room-settings.ts";
export { loadRoomSnapshot } from "./room-snapshot.ts";
export type {
  MatchDraftSnapshot,
  MatchRow,
  MemberRow,
  RoomRow,
  RoomSnapshot,
} from "./room-types.ts";

export async function completeRoom(room: RoomRow) {
  assertRoomIsOpen(room);

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `UPDATE rooms
         SET phase = 'completed'
         WHERE id = ?`,
      )
      .run(roomIdParam(room));
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
