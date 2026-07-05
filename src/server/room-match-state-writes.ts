import { getDb } from "./db.ts";
import { isFinalMatchStatus } from "./room-model.ts";
import { deleteMatchDraft, replaceConfirmedSets } from "./room-result-sets.ts";
import type { MatchRow } from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

export function saveFinalMatchSets(
  matchId: string,
  finalSets: SetScore[],
  currentStatus: MatchRow["status"],
) {
  replaceConfirmedSets(matchId, finalSets);
  deleteMatchDraft(matchId);
  getDb()
    .prepare("UPDATE matches SET status = ? WHERE id = ?")
    .run(
      isFinalMatchStatus(currentStatus) ? "corrected" : "completed",
      matchId,
    );
}

export function clearMatchProgress(matchId: string) {
  replaceConfirmedSets(matchId, []);
  deleteMatchDraft(matchId);
  getDb()
    .prepare("UPDATE matches SET status = 'scheduled' WHERE id = ?")
    .run(matchId);
}

export function saveInProgressDraft(
  matchId: string,
  activeSetIndex: number,
  sets: SetScore[],
  updatedAt: string,
) {
  replaceConfirmedSets(matchId, []);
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
    .run(matchId, activeSetIndex, JSON.stringify(sets), updatedAt);
  getDb()
    .prepare(
      `UPDATE matches
       SET status = 'in_progress'
       WHERE id = ?`,
    )
    .run(matchId);
}
