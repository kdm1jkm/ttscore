import { getDb, nowIso } from "./db.ts";
import { createOpaqueId } from "./ids.ts";
import {
  assertRoomIsOpen,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import { getMatch, getMatchSets } from "./room-match-queries.ts";
import { isFinalMatchStatus, parseScoringRule } from "./room-model.ts";
import { deleteMatchDraft, replaceConfirmedSets } from "./room-result-sets.ts";
import { winnerFromSets } from "./room-scoring.ts";
import type { MatchRow, RoomRow } from "./room-types.ts";
import { countSets, type SetScore, validateResult } from "./tournament.ts";

type ResultSubmission = {
  id: string;
  match_id: string;
  submitted_by_member_id: string;
  player_a_sets: number;
  player_b_sets: number;
  sets_json: string;
  created_at: string;
};

export async function submitResult(
  room: RoomRow,
  input: {
    matchId: string;
    sets: SetScore[];
  },
) {
  assertRoomIsOpen(room);

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  if (isFinalMatchStatus(match.status)) {
    throw new Error("이미 완료된 경기입니다.");
  }

  const validation = validateResult(
    room.match_format,
    input.sets,
    parseScoringRule(room),
  );

  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const setCounts = countSets(input.sets);
  const submission: ResultSubmission = {
    id: createOpaqueId(),
    match_id: match.id,
    submitted_by_member_id: match.player_a_member_id,
    player_a_sets: setCounts.playerASets,
    player_b_sets: setCounts.playerBSets,
    sets_json: JSON.stringify(input.sets),
    created_at: nowIso(),
  };

  getDb()
    .prepare(
      `INSERT INTO result_submissions (
        id, match_id, submitted_by_member_id, player_a_sets, player_b_sets,
        sets_json, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
    )
    .run(
      submission.id,
      submission.match_id,
      submission.submitted_by_member_id,
      submission.player_a_sets,
      submission.player_b_sets,
      submission.sets_json,
      submission.created_at,
    );

  confirmSubmission(submission, match);
}

export async function correctResult(
  room: RoomRow,
  input: { matchId: string; sets: SetScore[] },
) {
  assertRoomIsOpen(room);

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  const validation = validateResult(
    room.match_format,
    input.sets,
    parseScoringRule(room),
  );

  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const previousSets = getMatchSets(match.id);
  const winnerId = winnerFromSets(match, input.sets);

  getDb().exec("BEGIN");
  try {
    replaceConfirmedSets(match.id, input.sets);
    deleteMatchDraft(match.id);
    getDb()
      .prepare(
        `UPDATE matches
         SET status = 'corrected', winner_member_id = ?, updated_at = ?
         WHERE room_id = ? AND id = ?`,
      )
      .run(winnerId, nowIso(), roomIdParam(room), match.id);
    logRoomEvent(room, "result.corrected", {
      matchId: match.id,
      previousSets,
      nextSets: input.sets,
      previousWinnerMemberId: match.winner_member_id,
      nextWinnerMemberId: winnerId,
    });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

function confirmSubmission(submission: ResultSubmission, match: MatchRow) {
  const sets = JSON.parse(submission.sets_json) as SetScore[];
  const winnerId = winnerFromSets(match, sets);

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        "UPDATE result_submissions SET status = CASE WHEN id = ? THEN 'confirmed' ELSE 'rejected' END WHERE match_id = ?",
      )
      .run(submission.id, match.id);
    replaceConfirmedSets(match.id, sets);
    deleteMatchDraft(match.id);
    getDb()
      .prepare(
        `UPDATE matches
         SET status = 'completed', winner_member_id = ?, confirmed_submission_id = ?,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(winnerId, submission.id, nowIso(), match.id);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
