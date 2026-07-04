import { getDb, getOne, nowIso } from "./db.ts";
import { assertRoomIsOpen, roomIdParam } from "./room-db-helpers.ts";
import type { RoomRow } from "./room-types.ts";
import type {
  MatchFormat,
  ResultPolicy,
  ScoringRule,
  TournamentMode,
} from "./tournament.ts";

export async function updateRoomSettings(
  room: RoomRow,
  input: {
    maxPlayers: number | null;
    allowGuests: boolean;
    autoApprove: boolean;
    matchFormat: MatchFormat;
    resultPolicy: ResultPolicy;
    tournamentMode: TournamentMode;
    scoringRule: ScoringRule;
    groupCount: number;
    knockoutQualifiersPerGroup: number;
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
  const tournamentMode = canChangeMatchSetup
    ? input.tournamentMode
    : room.tournament_mode;
  const scoringRuleJson = canChangeMatchSetup
    ? JSON.stringify(input.scoringRule)
    : room.scoring_rule_json;
  const groupCount = canChangeMatchSetup ? input.groupCount : room.group_count;
  const knockoutQualifiersPerGroup = canChangeMatchSetup
    ? input.knockoutQualifiersPerGroup
    : room.knockout_qualifiers_per_group;

  getDb()
    .prepare(
      `UPDATE rooms
       SET max_players = ?, allow_guests = ?, auto_approve = ?, match_format = ?,
           result_policy = ?, tournament_mode = ?, scoring_rule_json = ?,
           group_count = ?, knockout_qualifiers_per_group = ?, updated_at = ?
       WHERE code = ?`,
    )
    .run(
      input.maxPlayers,
      input.allowGuests ? 1 : 0,
      input.autoApprove ? 1 : 0,
      matchFormat,
      input.resultPolicy,
      tournamentMode,
      scoringRuleJson,
      groupCount,
      knockoutQualifiersPerGroup,
      nowIso(),
      room.code,
    );
}
