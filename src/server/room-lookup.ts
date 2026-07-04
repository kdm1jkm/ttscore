import { getOne } from "./db.ts";
import type { RoomRow } from "./room-types.ts";

export function getRoomByCode(roomCode: string) {
  return getOne<RoomRow>("SELECT * FROM rooms WHERE code = ?", roomCode);
}
