import { getDb } from "./db.ts";
import {
  assertRoomIsOpen,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import {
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

  if (roomHasMatches(room)) {
    return;
  }

  const update = roomSettingsUpdate({
    canChangeMatchSetup: true,
    current: room,
    next: input,
  });

  getDb()
    .$client.prepare(
      `UPDATE rooms
       SET match_format = ?,
           scoring_rule_json = ?
      WHERE id = ?`,
    )
    .run(update.matchFormat, update.scoringRuleJson, roomIdParam(room));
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
    .$client.prepare(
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

export async function updateRoomDetailedScoreSetting(
  room: RoomRow,
  detailedScoreEnabled: boolean,
) {
  assertRoomIsOpen(room);

  if (roomHasMatches(room)) {
    return;
  }

  getDb()
    .$client.prepare(
      `UPDATE rooms
       SET detailed_score_enabled = ?
       WHERE id = ?`,
    )
    .run(detailedScoreEnabled ? 1 : 0, roomIdParam(room));
}
