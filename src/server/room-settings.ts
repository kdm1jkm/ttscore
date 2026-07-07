import { getDb } from "./db.ts";
import {
  assertRoomIsOpen,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import type { HandicapSettings } from "./room-handicap.ts";
import { roomSettingsUpdate } from "./room-model.ts";
import type { RoomRow } from "./room-types.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function updateRoomSettings(
  room: RoomRow,
  input: {
    handicap: HandicapSettings;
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
       SET match_format = ?,
           scoring_rule_json = ?,
           handicap_enabled = ?,
           handicap_formula = ?,
           max_handicap = ?
      WHERE id = ?`,
    )
    .run(
      update.matchFormat,
      update.scoringRuleJson,
      update.handicapEnabled ?? room.handicap_enabled,
      update.handicapFormula ?? room.handicap_formula,
      update.maxHandicap ?? room.max_handicap,
      roomIdParam(room),
    );
}
