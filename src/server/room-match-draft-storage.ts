import { getDb } from "./db.ts";
import {
  type MatchStatus,
  nextFinalMatchStatus,
  type SetScore,
} from "./tournament.ts";

export function saveFinalMatchSets(
  matchId: string,
  finalSets: SetScore[],
  currentStatus: MatchStatus,
) {
  replaceSavedMatchResult(matchId, finalSets);
  updateMatchStatus(matchId, nextFinalMatchStatus(currentStatus));
}

export function clearMatchProgress(matchId: string) {
  replaceSavedMatchResult(matchId, []);
  updateMatchStatus(matchId, "scheduled");
}

export function saveInProgressDraft({
  activeSetIndex,
  matchId,
  sets,
  updatedAt,
}: {
  activeSetIndex: number;
  matchId: string;
  sets: SetScore[];
  updatedAt: string;
}) {
  replaceConfirmedSets(matchId, []);
  getDb()
    .$client.prepare(
      `INSERT INTO match_drafts (
        match_id, active_set_index, sets_json, updated_at
      ) VALUES (?, ?, ?, ?)
      ON CONFLICT(match_id) DO UPDATE SET
        active_set_index = excluded.active_set_index,
        sets_json = excluded.sets_json,
        updated_at = excluded.updated_at`,
    )
    .run(matchId, activeSetIndex, JSON.stringify(sets), updatedAt);
  updateMatchStatus(matchId, "in_progress");
}

function updateMatchStatus(matchId: string, status: MatchStatus) {
  getDb()
    .$client.prepare("UPDATE matches SET status = ? WHERE id = ?")
    .run(status, matchId);
}

function replaceSavedMatchResult(matchId: string, sets: SetScore[]) {
  replaceConfirmedSets(matchId, sets);
  deleteMatchDraft(matchId);
}

function replaceConfirmedSets(matchId: string, sets: SetScore[]) {
  getDb()
    .$client.prepare("DELETE FROM match_sets WHERE match_id = ?")
    .run(matchId);

  const insertSet = getDb().$client.prepare(
    `INSERT INTO match_sets (
      match_id, set_index, player_a_score, player_b_score, winner_side
    ) VALUES (?, ?, ?, ?, ?)`,
  );

  sets.forEach((set, index) => {
    insertSet.run(
      matchId,
      index + 1,
      set.winner ? null : set.playerAScore,
      set.winner ? null : set.playerBScore,
      set.winner ?? null,
    );
  });
}

function deleteMatchDraft(matchId: string) {
  getDb()
    .$client.prepare("DELETE FROM match_drafts WHERE match_id = ?")
    .run(matchId);
}
