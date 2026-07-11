import { getDb, withTransaction } from "./db.ts";
import { assertRoomIsOpen, roomIdParam } from "./room-db-helpers.ts";
import type { RoomRow } from "./room-types.ts";

export async function completeRoom(room: RoomRow) {
  assertRoomIsOpen(room);

  withTransaction(() => {
    getDb()
      .$client.prepare(
        `UPDATE rooms
         SET phase = 'completed'
         WHERE id = ?`,
      )
      .run(roomIdParam(room));
  });
}
