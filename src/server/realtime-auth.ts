import { DatabaseSync } from "node:sqlite";
import { resolveDatabasePath } from "./database-path.ts";

let db: DatabaseSync | undefined;
const databasePath = resolveDatabasePath();

type RoomAuthRow = {
  code: string;
};

export function canJoinPrivateRealtimeRoom(
  roomCode: string,
  _cookieHeader: string | undefined,
) {
  try {
    const room = getOne<RoomAuthRow>(
      "SELECT code FROM rooms WHERE code = ?",
      roomCode,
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
