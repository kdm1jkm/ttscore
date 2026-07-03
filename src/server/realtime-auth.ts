import { DatabaseSync } from "node:sqlite";
import { resolveDatabasePath } from "./database-path.ts";

let db: DatabaseSync | undefined;
const databasePath = resolveDatabasePath();

type RoomAuthRow = {
  id: Uint8Array;
  code: string;
  password_hash: string | null;
};

function parseCookieHeader(cookieHeader: string | undefined) {
  const cookies = new Map<string, string>();

  for (const part of (cookieHeader ?? "").split(";")) {
    const [name, ...valueParts] = part.trim().split("=");

    if (!name || valueParts.length === 0) {
      continue;
    }

    cookies.set(name, decodeURIComponent(valueParts.join("=")));
  }

  return cookies;
}

export function canJoinPrivateRealtimeRoom(
  roomCode: string,
  cookieHeader: string | undefined,
) {
  try {
    const room = getOne<RoomAuthRow>(
      "SELECT id, code, password_hash FROM rooms WHERE code = ?",
      roomCode,
    );

    if (!room) {
      return false;
    }

    if (!room.password_hash) {
      return true;
    }

    const cookies = parseCookieHeader(cookieHeader);
    const roomId = Buffer.from(room.id);
    const guestToken = cookies.get(`ttscore_guest_${room.code}`);

    if (
      guestToken &&
      getOne<{ id: string }>(
        "SELECT id FROM room_members WHERE room_id = ? AND guest_token = ?",
        roomId,
        guestToken,
      )
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

function getOne<T>(sql: string, ...params: unknown[]) {
  db ??= new DatabaseSync(databasePath);
  return db.prepare(sql).get(...params) as T | undefined;
}
