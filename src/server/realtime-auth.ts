import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

let db: DatabaseSync | undefined;
const databasePath =
  process.env.TTSCORE_DB_PATH || join(process.cwd(), ".data", "ttscore.sqlite");

type RoomAuthRow = {
  id: Uint8Array;
  code: string;
  password_hash: string | null;
};

type SessionAuthRow = {
  user_id: string;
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

    const sessionId = cookies.get("ttscore_session");
    const session =
      sessionId &&
      getOne<SessionAuthRow>(
        "SELECT user_id FROM sessions WHERE id = ? AND expires_at > ?",
        sessionId,
        new Date().toISOString(),
      );

    return Boolean(
      session &&
        getOne<{ id: string }>(
          "SELECT id FROM room_members WHERE room_id = ? AND user_id = ?",
          roomId,
          session.user_id,
        ),
    );
  } catch {
    return false;
  }
}

function getOne<T>(sql: string, ...params: unknown[]) {
  db ??= new DatabaseSync(databasePath);
  return db.prepare(sql).get(...params) as T | undefined;
}
