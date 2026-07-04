import { getDb, getOne, nowIso } from "./db.ts";
import { createOpaqueId } from "./ids.ts";
import {
  assertRoomIsOpen,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import { advanceKnockoutWinner } from "./room-knockout-advancement.ts";
import { getMatch, getMatchSets } from "./room-match-queries.ts";
import { isFinalMatchStatus, parseScoringRule } from "./room-model.ts";
import { winnerFromSets } from "./room-scoring.ts";
import type { MatchRow, RoomRow, SubmissionRow } from "./room-types.ts";
import { countSets, type SetScore, validateResult } from "./tournament.ts";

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
  const submission: SubmissionRow = {
    id: createOpaqueId(),
    match_id: match.id,
    submitted_by_member_id: match.player_a_member_id,
    player_a_sets: setCounts.playerASets,
    player_b_sets: setCounts.playerBSets,
    sets_json: JSON.stringify(input.sets),
    status: "pending",
    created_at: nowIso(),
    submitter_name: match.player_a_name,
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

  confirmSubmission(room, submission, match);
}

export async function confirmResult(room: RoomRow, submissionId: string) {
  assertRoomIsOpen(room);

  const submission = getOne<SubmissionRow>(
    `SELECT rs.*, rm.display_name AS submitter_name
     FROM result_submissions rs
     JOIN room_members rm ON rm.id = rs.submitted_by_member_id
     JOIN matches m ON m.id = rs.match_id
     WHERE rs.id = ? AND m.room_id = ?`,
    submissionId,
    roomIdParam(room),
  );

  if (!submission) {
    throw new Error("제출 결과를 찾을 수 없습니다.");
  }

  const match = getMatch(room, submission.match_id);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  confirmSubmission(room, submission, match);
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

function replaceConfirmedSets(matchId: string, sets: SetScore[]) {
  getDb().prepare("DELETE FROM match_sets WHERE match_id = ?").run(matchId);

  sets.forEach((set, index) => {
    getDb()
      .prepare(
        `INSERT INTO match_sets (
          id, match_id, set_index, player_a_score, player_b_score
        ) VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        createOpaqueId(),
        matchId,
        index + 1,
        set.playerAScore,
        set.playerBScore,
      );
  });
}

function deleteMatchDraft(matchId: string) {
  getDb().prepare("DELETE FROM match_drafts WHERE match_id = ?").run(matchId);
}

function confirmSubmission(
  room: RoomRow,
  submission: SubmissionRow,
  match: MatchRow,
) {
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

  if (match.stage === "knockout") {
    advanceKnockoutWinner(room, {
      ...match,
      winner_member_id: winnerId,
      status: "completed",
    });
  }
}
