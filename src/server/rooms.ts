import { getDb, withTransaction } from "./db.ts";
import { assertRoomIsOpen, roomIdParam } from "./room-db-helpers.ts";
import type { RoomRow } from "./room-types.ts";

export { createRoom } from "./room-create.ts";
export { getRoomByCode } from "./room-lookup.ts";
export type {
  ChangeMatchDraftScoreInput,
  MatchDraftSaveResult,
  SaveMatchDraftInput,
} from "./room-match-drafts.ts";
export { changeMatchDraftScore, saveMatchDraft } from "./room-match-drafts.ts";
export {
  addMember,
  deleteMember,
  moveMember,
  shuffleMembers,
} from "./room-members.ts";
export { generateSchedule } from "./room-schedule.ts";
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

  withTransaction(() => {
    getDb()
      .prepare(
        `UPDATE rooms
         SET phase = 'completed'
         WHERE id = ?`,
      )
      .run(roomIdParam(room));
  });
}
