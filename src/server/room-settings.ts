import { getDb, getOne, nowIso } from "./db.ts";
import { assertRoomIsOpen, roomIdParam } from "./room-db-helpers.ts";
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

  const matchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;
  const canChangeMatchSetup = !matchCount;
  const matchFormat = canChangeMatchSetup
    ? input.matchFormat
    : room.match_format;
  const scoringRuleJson = canChangeMatchSetup
    ? JSON.stringify(input.scoringRule)
    : room.scoring_rule_json;

  getDb()
    .prepare(
      `UPDATE rooms
       SET match_format = ?, scoring_rule_json = ?, updated_at = ?
      WHERE code = ?`,
    )
    .run(matchFormat, scoringRuleJson, nowIso(), room.code);
}
