import { getDb, nowIso } from "./db.ts";
import { base64UrlToUuidBytes, createRoomCode } from "./ids.ts";
import { defaultRoomName } from "./room-model.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function createRoom(input: {
  name: string;
  matchFormat: MatchFormat;
  scoringRule: ScoringRule;
}) {
  const code = createRoomCode();
  const roomId = base64UrlToUuidBytes(code);
  const now = nowIso();
  const roomName = input.name.trim() || defaultRoomName(new Date(now));

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `INSERT INTO rooms (
          id, code, name, match_format, scoring_rule_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        roomId,
        code,
        roomName,
        input.matchFormat,
        JSON.stringify(input.scoringRule),
        now,
        now,
      );
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }

  return code;
}
