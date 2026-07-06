import { getDb } from "./db.ts";
import {
  assertRoomIsOpen,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import { stringifyScoringRule } from "./room-model.ts";
import type { RoomRow } from "./room-types.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function updateRoomSettings(
  room: RoomRow,
  input: {
    matchFormat: MatchFormat;
    scoringRule: ScoringRule;
  },
) {
  assertRoomIsOpen(room);

  const canChangeMatchSetup = !roomHasMatches(room);
  const matchFormat = canChangeMatchSetup
    ? input.matchFormat
    : room.match_format;
  const scoringRuleJson = canChangeMatchSetup
    ? stringifyScoringRule(input.scoringRule)
    : room.scoring_rule_json;

  getDb()
    .prepare(
      `UPDATE rooms
       SET match_format = ?, scoring_rule_json = ?
      WHERE id = ?`,
    )
    .run(matchFormat, scoringRuleJson, roomIdParam(room));
}
