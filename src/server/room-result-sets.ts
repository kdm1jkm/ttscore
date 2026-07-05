import { getDb } from "./db.ts";
import type { SetScore } from "./tournament.ts";

export function replaceConfirmedSets(matchId: string, sets: SetScore[]) {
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

export function deleteMatchDraft(matchId: string) {
  getDb().prepare("DELETE FROM match_drafts WHERE match_id = ?").run(matchId);
}
