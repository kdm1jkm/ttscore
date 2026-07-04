import { getDb, nowIso } from "./db.ts";
import { base64UrlToUuidBytes, createRoomCode } from "./ids.ts";
import { defaultRoomName } from "./room-model.ts";
import type {
  MatchFormat,
  ResultPolicy,
  ScoringRule,
  TournamentMode,
} from "./tournament.ts";

export async function createRoom(input: {
  name: string;
  maxPlayers: number | null;
  allowGuests: boolean;
  autoApprove: boolean;
  matchFormat: MatchFormat;
  resultPolicy: ResultPolicy;
  tournamentMode: TournamentMode;
  scoringRule: ScoringRule;
  groupCount: number;
  knockoutQualifiersPerGroup: number;
}) {
  const code = createRoomCode();
  const roomId = base64UrlToUuidBytes(code);
  const tableNumbers = ["1"];
  const now = nowIso();
  const roomName = input.name.trim() || defaultRoomName(new Date(now));

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `INSERT INTO rooms (
          id, code, name, max_players,
          allow_guests, auto_approve, match_format, result_policy,
          tournament_mode, phase, scoring_rule_json, group_count,
          knockout_qualifiers_per_group, table_count, table_numbers_json,
          status, is_completed, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'setup', ?, ?, ?, ?, ?, 'setup', 0, ?, ?)`,
      )
      .run(
        roomId,
        code,
        roomName,
        input.maxPlayers,
        input.allowGuests ? 1 : 0,
        input.autoApprove ? 1 : 0,
        input.matchFormat,
        input.resultPolicy,
        input.tournamentMode,
        JSON.stringify(input.scoringRule),
        input.groupCount,
        input.knockoutQualifiersPerGroup,
        tableNumbers.length,
        JSON.stringify(tableNumbers),
        now,
        now,
      );
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }

  return code;
}
