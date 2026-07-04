import { getDb } from "./db.ts";
import { createUuidV7Bytes, uuidBytesToBase64Url } from "./ids.ts";
import { defaultRoomName } from "./room-model.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function createRoom(input: {
  name: string;
  matchFormat: MatchFormat;
  scoringRule: ScoringRule;
}) {
  const roomId = createUuidV7Bytes();
  const code = uuidBytesToBase64Url(roomId);
  const roomName = input.name.trim() || defaultRoomName(new Date());

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `INSERT INTO rooms (
          id, name, match_format, scoring_rule_json
        ) VALUES (?, ?, ?, ?)`,
      )
      .run(
        roomId,
        roomName,
        input.matchFormat,
        JSON.stringify(input.scoringRule),
      );
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }

  return code;
}
