import { getDb, nowIso } from "./db.ts";
import { assertRoomIsOpen } from "./room-db-helpers.ts";
import { getMatch } from "./room-match-queries.ts";
import { isFinalMatchStatus, parseScoringRule } from "./room-model.ts";
import { clampDraftIndex, sanitizeDraftSets } from "./room-scoring.ts";
import type { MatchDraftSnapshot, RoomRow } from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

export async function saveMatchDraft(
  room: RoomRow,
  input: {
    matchId: string;
    activeSetIndex: number;
    sets: SetScore[];
  },
) {
  assertRoomIsOpen(room);

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  if (isFinalMatchStatus(match.status)) {
    return null;
  }

  const sets = sanitizeDraftSets(input.sets, parseScoringRule(room));

  if (sets.length === 0) {
    throw new Error("진행 점수를 찾을 수 없습니다.");
  }

  const activeSetIndex = clampDraftIndex(input.activeSetIndex, sets.length);
  const updatedAt = nowIso();

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `INSERT INTO match_drafts (
          match_id, active_set_index, sets_json, updated_by_member_id, updated_at
        ) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(match_id) DO UPDATE SET
          active_set_index = excluded.active_set_index,
          sets_json = excluded.sets_json,
          updated_by_member_id = excluded.updated_by_member_id,
          updated_at = excluded.updated_at`,
      )
      .run(
        match.id,
        activeSetIndex,
        JSON.stringify(sets),
        match.player_a_member_id,
        updatedAt,
      );
    getDb()
      .prepare(
        `UPDATE matches
         SET status = CASE WHEN status = 'scheduled' THEN 'in_progress' ELSE status END,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(updatedAt, match.id);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }

  return {
    roomCode: room.code,
    matchId: match.id,
    activeSetIndex,
    sets,
    updatedAt: Date.parse(updatedAt),
  } satisfies MatchDraftSnapshot;
}
