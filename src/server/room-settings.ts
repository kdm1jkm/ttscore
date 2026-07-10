import { getDb } from "./db.ts";
import {
  assertRoomIsOpen,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import {
  defaultHandicapSettings,
  type HandicapSettings,
  normalizeHandicapSettings,
} from "./room-handicap.ts";
import { roomSettingsUpdate } from "./room-model.ts";
import type { RoomRow } from "./room-types.ts";
import type { MatchFormat, ScoringRule } from "./tournament.ts";

export async function updateRoomMatchFormat(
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
    next: {
      ...input,
      handicap: defaultHandicapSettings(),
    },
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

export async function updateRoomHandicapSettings(
  room: RoomRow,
  input: HandicapSettings,
) {
  assertRoomIsOpen(room);

  if (roomHasMatches(room)) {
    return;
  }

  const handicap = normalizeHandicapSettings(input);

  getDb()
    .prepare(
      `UPDATE rooms
       SET handicap_enabled = ?,
           handicap_formula = ?,
           max_handicap = ?
      WHERE id = ?`,
    )
    .run(
      handicap.enabled ? 1 : 0,
      handicap.formula,
      handicap.maxHandicap,
      roomIdParam(room),
    );
}
