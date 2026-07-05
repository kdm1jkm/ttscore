import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createUuidV7Bytes, uuidBytesToBase64Url } from "../src/server/ids.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

test("realtime room join requires an existing room code", async () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "ttscore-")), "test.sqlite");
  process.env.TTSCORE_DB_PATH = dbPath;

  const { createRoom } = await import("../src/server/rooms.ts");

  const existingCode = await createRoom({
    name: "Realtime test",
    matchFormat: "FT1",
    scoringRule: scoringRuleForFormat("FT1"),
  });
  const missingCode = roomCode();

  const { canJoinPrivateRealtimeRoom } = await import(
    "../src/server/realtime-auth.ts"
  );

  assert.equal(canJoinPrivateRealtimeRoom(existingCode, undefined), true);
  assert.equal(canJoinPrivateRealtimeRoom(missingCode, undefined), false);
});

function roomCode() {
  return uuidBytesToBase64Url(createUuidV7Bytes());
}
