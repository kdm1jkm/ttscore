import { getDb } from "./db.ts";
import { isFinalMatchStatus } from "./room-model.ts";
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

function replaceConfirmedSets(matchId: string, sets: SetScore[]) {
  getDb().prepare("DELETE FROM match_sets WHERE match_id = ?").run(matchId);

  const insertSet = getDb().prepare(
    `INSERT INTO match_sets (
      match_id, set_index, player_a_score, player_b_score
    ) VALUES (?, ?, ?, ?)`,
  );

  sets.forEach((set, index) => {
    insertSet.run(matchId, index + 1, set.playerAScore, set.playerBScore);
  });
}

function deleteMatchDraft(matchId: string) {
  getDb().prepare("DELETE FROM match_drafts WHERE match_id = ?").run(matchId);
}
