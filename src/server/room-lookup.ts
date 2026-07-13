import { getOne } from "./db.ts";
import { base64UrlToUuidBytes, uuidBytesToBase64Url } from "./ids.ts";
import type { RoomRow } from "./room-types.ts";

type StoredRoomRow = Omit<RoomRow, "code">;

export function getRoomByCode(roomCode: string): RoomRow | undefined {
  let roomId: Uint8Array;

  try {
    roomId = base64UrlToUuidBytes(roomCode);
  } catch {
    return undefined;
  }

  const room = getOne<StoredRoomRow>(
    `SELECT id, name, match_format, phase, scoring_rule_json,
            handicap_enabled, handicap_formula, max_handicap,
            detailed_score_enabled
     FROM rooms
     WHERE id = ?`,
    Buffer.from(roomId),
  );

  return room
    ? {
        ...room,
        code: uuidBytesToBase64Url(room.id),
      }
    : undefined;
}
