import { getDb, withTransaction } from "./db.ts";
import { createUuidV7Bytes, uuidBytesToBase64Url } from "./ids.ts";
import { defaultRoomName, stringifyScoringRule } from "./room-model.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function createRoom(input: {
  name: string;
  matchFormat: MatchFormat;
  scoringRule: ScoringRule;
}) {
  const roomId = createUuidV7Bytes();
  const code = uuidBytesToBase64Url(roomId);
  const roomName = input.name.trim() || defaultRoomName(new Date());

  withTransaction(() => {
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
        stringifyScoringRule(input.scoringRule),
      );
  });

  return code;
}
