import { getOne } from "./db.ts";
import type { RoomRow } from "./room-types.ts";

export function getRoomByCode(roomCode: string) {
  return getOne<RoomRow>(
    `SELECT id, code, name, match_format, phase, scoring_rule_json, status,
            is_completed, created_at
     FROM rooms
     WHERE code = ?`,
    roomCode,
  );
}
