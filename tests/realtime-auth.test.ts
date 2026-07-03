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

test("realtime room join requires an existing room code", async () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "ttscore-")), "test.sqlite");
  process.env.TTSCORE_DB_PATH = dbPath;

  const setupDb = new DatabaseSync(dbPath);
  setupDb.exec(`
    CREATE TABLE rooms (
      id BLOB PRIMARY KEY,
      code TEXT NOT NULL UNIQUE
    );
  `);

  const existingCode = roomCode();
  const missingCode = roomCode();
  const roomId = Buffer.from(base64UrlToUuidBytes(existingCode));

  setupDb
    .prepare("INSERT INTO rooms (id, code) VALUES (?, ?)")
    .run(roomId, existingCode);
  setupDb.close();

  const { canJoinPrivateRealtimeRoom } = await import(
    "../src/server/realtime-auth.ts"
  );

  assert.equal(canJoinPrivateRealtimeRoom(existingCode, undefined), true);
  assert.equal(canJoinPrivateRealtimeRoom(missingCode, undefined), false);
});

function roomCode() {
  return uuidBytesToBase64Url(createUuidV7Bytes());
}
