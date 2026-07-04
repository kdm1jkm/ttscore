import { DatabaseSync } from "node:sqlite";
import { resolveDatabasePath } from "./database-path.ts";
import { base64UrlToUuidBytes } from "./ids.ts";

let db: DatabaseSync | undefined;
const databasePath = resolveDatabasePath();

type RoomAuthRow = {
  id: Uint8Array;
};

export function canJoinPrivateRealtimeRoom(
  roomCode: string,
  _cookieHeader: string | undefined,
) {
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

function getOne<T>(sql: string, ...params: unknown[]) {
  db ??= new DatabaseSync(databasePath);
  return db.prepare(sql).get(...params) as T | undefined;
}
