import { getDb, nowIso } from "./db.ts";
import { assertRoomIsOpen } from "./room-db-helpers.ts";
import { getMatch } from "./room-match-queries.ts";
import { isFinalMatchStatus, parseScoringRule } from "./room-model.ts";
import { deleteMatchDraft, replaceConfirmedSets } from "./room-result-sets.ts";
import { clampDraftIndex, sanitizeDraftSets } from "./room-scoring.ts";
import type { MatchDraftSnapshot, RoomRow } from "./room-types.ts";
import { type SetScore, validateResult } from "./tournament.ts";

export type MatchStateSaveResult =
  | { kind: "draft"; draft: MatchDraftSnapshot; refreshRoom: boolean }
  | { kind: "final"; draft: MatchDraftSnapshot; matchId: string }
  | { kind: "clear"; matchId: string; refreshRoom: boolean };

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

  const scoringRule = parseScoringRule(room);
  const sets = sanitizeDraftSets(input.sets, scoringRule);

  if (sets.length === 0) {
    throw new Error("진행 점수를 찾을 수 없습니다.");
  }

  const activeSetIndex = clampDraftIndex(input.activeSetIndex, sets.length);
  const updatedAt = nowIso();
  const draft = {
    roomCode: room.code,
    matchId: match.id,
    activeSetIndex,
    sets,
    updatedAt: Date.parse(updatedAt),
  } satisfies MatchDraftSnapshot;
  const validation = validateResult(room.match_format, sets, scoringRule);

  getDb().exec("BEGIN");
  try {
    if (validation.ok) {
      replaceConfirmedSets(match.id, sets);
      deleteMatchDraft(match.id);
      getDb()
        .prepare("UPDATE matches SET status = ? WHERE id = ?")
        .run(
          isFinalMatchStatus(match.status) ? "corrected" : "completed",
          match.id,
        );
      getDb().exec("COMMIT");
      return { kind: "final", draft, matchId: match.id };
    }

    if (sets.every((set) => set.playerAScore === 0 && set.playerBScore === 0)) {
      replaceConfirmedSets(match.id, []);
      deleteMatchDraft(match.id);
      getDb()
        .prepare("UPDATE matches SET status = 'scheduled' WHERE id = ?")
        .run(match.id);
      getDb().exec("COMMIT");
      return {
        kind: "clear",
        matchId: match.id,
        refreshRoom: match.status !== "scheduled",
      };
    }

    replaceConfirmedSets(match.id, []);
    getDb()
      .prepare(
        `INSERT INTO match_drafts (
          match_id, active_set_index, sets_json, updated_at
        ) VALUES (?, ?, ?, ?)
        ON CONFLICT(match_id) DO UPDATE SET
          active_set_index = excluded.active_set_index,
          sets_json = excluded.sets_json,
          updated_at = excluded.updated_at`,
      )
      .run(match.id, activeSetIndex, JSON.stringify(sets), updatedAt);
    getDb()
      .prepare(
        `UPDATE matches
         SET status = 'in_progress'
         WHERE id = ?`,
      )
      .run(match.id);
    getDb().exec("COMMIT");
    return {
      kind: "draft",
      draft,
      refreshRoom: match.status !== "in_progress",
    };
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
