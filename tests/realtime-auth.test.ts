import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import {
  base64UrlToUuidBytes,
  createUuidV7Bytes,
  uuidBytesToBase64Url,
} from "../src/server/ids.ts";

test("private realtime room requires membership for password rooms", async () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "ttscore-")), "test.sqlite");
  process.env.TTSCORE_DB_PATH = dbPath;

  const setupDb = new DatabaseSync(dbPath);
  setupDb.exec(`
    CREATE TABLE rooms (
      id BLOB PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      password_hash TEXT
    );
    CREATE TABLE room_members (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL,
      user_id TEXT,
      guest_token TEXT
    );
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
  `);

  const openCode = roomCode();
  const lockedCode = roomCode();
  const openRoomId = Buffer.from(base64UrlToUuidBytes(openCode));
  const lockedRoomId = Buffer.from(base64UrlToUuidBytes(lockedCode));

  setupDb
    .prepare("INSERT INTO rooms (id, code, password_hash) VALUES (?, ?, NULL)")
    .run(openRoomId, openCode);
  setupDb
    .prepare("INSERT INTO rooms (id, code, password_hash) VALUES (?, ?, ?)")
    .run(lockedRoomId, lockedCode, "hash");
  setupDb
    .prepare(
      "INSERT INTO room_members (id, room_id, guest_token) VALUES (?, ?, ?)",
    )
    .run("guest-member", lockedRoomId, "guest-token");
  setupDb
    .prepare("INSERT INTO room_members (id, room_id, user_id) VALUES (?, ?, ?)")
    .run("user-member", lockedRoomId, "user-1");
  setupDb
    .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
    .run("session-1", "user-1", new Date(Date.now() + 60_000).toISOString());
  setupDb.close();

  const { canJoinPrivateRealtimeRoom } = await import(
    "../src/server/realtime-auth.ts"
  );

  assert.equal(canJoinPrivateRealtimeRoom(openCode, undefined), true);
  assert.equal(canJoinPrivateRealtimeRoom(lockedCode, undefined), false);
  assert.equal(
    canJoinPrivateRealtimeRoom(
      lockedCode,
      `ttscore_guest_${lockedCode}=guest-token`,
    ),
    true,
  );
  assert.equal(
    canJoinPrivateRealtimeRoom(lockedCode, "ttscore_session=session-1"),
    true,
  );
});

function roomCode() {
  return uuidBytesToBase64Url(createUuidV7Bytes());
}
