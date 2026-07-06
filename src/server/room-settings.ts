import { getDb } from "./db.ts";
import {
  assertRoomIsOpen,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import { roomSettingsUpdate } from "./room-model.ts";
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

  const update = roomSettingsUpdate({
    canChangeMatchSetup: !roomHasMatches(room),
    current: room,
    next: input,
  });

  getDb()
    .prepare(
      `UPDATE rooms
       SET match_format = ?, scoring_rule_json = ?
      WHERE id = ?`,
    )
    .run(update.matchFormat, update.scoringRuleJson, roomIdParam(room));
}
