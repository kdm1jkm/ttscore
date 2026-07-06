import { getOne } from "./db.ts";
import { base64UrlToUuidBytes } from "./ids.ts";
import type { RoomRow } from "./room-types.ts";

type RoomAuthRow = Pick<RoomRow, "id">;

export function canJoinRealtimeRoom(roomCode: string) {
  try {
    const roomId = base64UrlToUuidBytes(roomCode);
    const room = getOne<RoomAuthRow>(
      "SELECT id FROM rooms WHERE id = ?",
      Buffer.from(roomId),
    );

    return Boolean(room);
  } catch {
    return false;
  }
}
