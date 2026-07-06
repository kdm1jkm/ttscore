import { getDb, withTransaction } from "./db.ts";
import { createUuidV7Bytes, uuidBytesToBase64Url } from "./ids.ts";
import { roomCreateValues } from "./room-model.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function createRoom(input: {
  name: string;
  matchFormat: MatchFormat;
  scoringRule: ScoringRule;
}) {
  const roomId = createUuidV7Bytes();
  const code = uuidBytesToBase64Url(roomId);
  const values = roomCreateValues(input);

  withTransaction(() => {
    getDb()
      .prepare(
        `INSERT INTO rooms (
          id, name, match_format, scoring_rule_json
        ) VALUES (?, ?, ?, ?)`,
      )
      .run(roomId, values.name, values.matchFormat, values.scoringRuleJson);
  });

  return code;
}
