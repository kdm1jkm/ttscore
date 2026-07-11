import { getDb, withTransaction } from "./db.ts";
import { createUuidV7Bytes, uuidBytesToBase64Url } from "./ids.ts";
import {
  defaultHandicapSettings,
  type HandicapSettings,
} from "./room-handicap.ts";
import { roomCreateValues } from "./room-model.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function createRoom(input: {
  name: string;
  matchFormat: MatchFormat;
  scoringRule: ScoringRule;
  detailedScoreEnabled?: boolean;
  handicap?: HandicapSettings;
}) {
  const roomId = createUuidV7Bytes();
  const code = uuidBytesToBase64Url(roomId);
  const values = roomCreateValues({
    ...input,
    handicap: input.handicap ?? defaultHandicapSettings(),
  });

  withTransaction(() => {
    getDb()
      .$client.prepare(
        `INSERT INTO rooms (
          id, name, match_format, scoring_rule_json,
          handicap_enabled, handicap_formula, max_handicap,
          detailed_score_enabled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        roomId,
        values.name,
        values.matchFormat,
        values.scoringRuleJson,
        values.handicapEnabled,
        values.handicapFormula,
        values.maxHandicap,
        values.detailedScoreEnabled,
      );
  });

  return code;
}
