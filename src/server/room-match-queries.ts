import { getAll, getOne } from "./db.ts";
import { roomIdParam } from "./room-db-helpers.ts";
import { clampDraftIndex } from "./room-scoring.ts";
import type {
  MatchDraftSnapshot,
  MatchRow,
  RoomRow,
  SubmissionRow,
} from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

export function getMatch(room: RoomRow, matchId: string) {
  return getOne<MatchRow>(
    `SELECT m.*, a.display_name AS player_a_name, b.display_name AS player_b_name
     FROM matches m
     JOIN room_members a ON a.id = m.player_a_member_id
     JOIN room_members b ON b.id = m.player_b_member_id
     WHERE m.room_id = ? AND m.id = ?`,
    roomIdParam(room),
    matchId,
  );
}

export function getMatches(room: RoomRow) {
  return getAll<MatchRow>(
    `SELECT m.*, a.display_name AS player_a_name, b.display_name AS player_b_name
     FROM matches m
     JOIN room_members a ON a.id = m.player_a_member_id
     JOIN room_members b ON b.id = m.player_b_member_id
     WHERE m.room_id = ?
     ORDER BY m.round_index ASC, m.sequence_index ASC`,
    roomIdParam(room),
  );
}

export function getMatchSets(matchId: string) {
  return getAll<{
    player_a_score: number;
    player_b_score: number;
  }>(
    `SELECT player_a_score, player_b_score
     FROM match_sets
     WHERE match_id = ?
     ORDER BY set_index ASC`,
    matchId,
  ).map((set) => ({
    playerAScore: set.player_a_score,
    playerBScore: set.player_b_score,
  }));
}

export function loadMatchSnapshots(room: RoomRow) {
  const setsByMatchId = new Map<string, SetScore[]>();
  const submissionsByMatchId = new Map<string, SubmissionRow[]>();
  const draftsByMatchId = new Map<string, MatchDraftSnapshot>();

  for (const set of getAll<{
    match_id: string;
    player_a_score: number;
    player_b_score: number;
  }>(
    `SELECT ms.match_id, ms.player_a_score, ms.player_b_score
     FROM match_sets ms
     JOIN matches m ON m.id = ms.match_id
     WHERE m.room_id = ?
     ORDER BY ms.match_id ASC, ms.set_index ASC`,
    roomIdParam(room),
  )) {
    const sets = setsByMatchId.get(set.match_id) ?? [];
    sets.push({
      playerAScore: set.player_a_score,
      playerBScore: set.player_b_score,
    });
    setsByMatchId.set(set.match_id, sets);
  }

  for (const submission of getAll<SubmissionRow>(
    `SELECT rs.*, rm.display_name AS submitter_name
     FROM result_submissions rs
     JOIN room_members rm ON rm.id = rs.submitted_by_member_id
     JOIN matches m ON m.id = rs.match_id
     WHERE m.room_id = ?
     ORDER BY rs.match_id ASC, rs.created_at DESC`,
    roomIdParam(room),
  )) {
    const submissions = submissionsByMatchId.get(submission.match_id) ?? [];
    submissions.push(submission);
    submissionsByMatchId.set(submission.match_id, submissions);
  }

  for (const draft of getAll<{
    match_id: string;
    active_set_index: number;
    sets_json: string;
    updated_at: string;
  }>(
    `SELECT md.match_id, md.active_set_index, md.sets_json, md.updated_at
     FROM match_drafts md
     JOIN matches m ON m.id = md.match_id
     WHERE m.room_id = ?`,
    roomIdParam(room),
  )) {
    const snapshot = matchDraftSnapshot(room.code, draft.match_id, draft);

    if (snapshot) {
      draftsByMatchId.set(draft.match_id, snapshot);
    }
  }

  return getMatches(room).map((match) => ({
    ...match,
    sets: setsByMatchId.get(match.id) ?? [],
    submissions: submissionsByMatchId.get(match.id) ?? [],
    draft: draftsByMatchId.get(match.id) ?? null,
  }));
}

function matchDraftSnapshot(
  roomCode: string,
  matchId: string,
  draft: {
    active_set_index: number;
    sets_json: string;
    updated_at: string;
  },
) {
  try {
    const sets = JSON.parse(draft.sets_json) as SetScore[];

    if (!Array.isArray(sets) || sets.length === 0) {
      return null;
    }

    return {
      roomCode,
      matchId,
      activeSetIndex: clampDraftIndex(draft.active_set_index, sets.length),
      sets,
      updatedAt: Date.parse(draft.updated_at),
    } satisfies MatchDraftSnapshot;
  } catch {
    return null;
  }
}
