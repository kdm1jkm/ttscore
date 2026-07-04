import { getAll, getDb, getOne, nowIso } from "./db.ts";
import { createOpaqueId } from "./ids.ts";
import {
  assertRoomIsOpen,
  insertScheduledMatch,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import {
  getMatch,
  getMatchSets,
  loadMatchSnapshots,
} from "./room-match-queries.ts";
import {
  displayRoomName,
  isFinalMatchStatus,
  parseScoringRule,
} from "./room-model.ts";
import {
  clampDraftIndex,
  sanitizeDraftSets,
  winnerFromSets,
} from "./room-scoring.ts";
import { standingInputsFromMatches } from "./room-standings.ts";
import type {
  MatchDraftSnapshot,
  MatchRow,
  MemberRow,
  RoomRow,
  RoomSnapshot,
  SubmissionRow,
} from "./room-types.ts";
import {
  calculateStandings,
  countSets,
  generateKnockoutFirstRound,
  pairKnockoutWinners,
  type SetScore,
  validateResult,
} from "./tournament.ts";

export { createRoom } from "./room-create.ts";
export { addMember, deleteMember, moveMember } from "./room-members.ts";
export { createKnockoutBracket, generateSchedule } from "./room-schedule.ts";
export { parseSetScores } from "./room-scoring.ts";
export { updateRoomSettings } from "./room-settings.ts";
export type {
  MatchDraftSnapshot,
  MatchRow,
  MemberRow,
  RoomRow,
  RoomSnapshot,
  SubmissionRow,
} from "./room-types.ts";

export function getRoomByCode(roomCode: string) {
  return getOne<RoomRow>("SELECT * FROM rooms WHERE code = ?", roomCode);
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

function advanceKnockoutWinner(room: RoomRow, completedMatch: MatchRow) {
  if (!completedMatch.bracket_round || !completedMatch.winner_member_id) {
    return;
  }

  const nextRound = completedMatch.bracket_round + 1;
  const existingNextRound = getOne<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM matches
     WHERE room_id = ? AND stage = 'knockout' AND bracket_round = ?`,
    roomIdParam(room),
    nextRound,
  )?.count;

  if (existingNextRound) {
    return;
  }

  const roundMatches = getAll<MatchRow>(
    `SELECT m.*, a.display_name AS player_a_name, b.display_name AS player_b_name
     FROM matches m
     JOIN room_members a ON a.id = m.player_a_member_id
     JOIN room_members b ON b.id = m.player_b_member_id
     WHERE m.room_id = ? AND m.stage = 'knockout' AND m.bracket_round = ?
     ORDER BY m.bracket_position ASC`,
    roomIdParam(room),
    completedMatch.bracket_round,
  ).map((match) => (match.id === completedMatch.id ? completedMatch : match));

  if (roundMatches.some((match) => !match.winner_member_id)) {
    return;
  }

  const winners = roundMatches
    .map((match) => match.winner_member_id)
    .filter((winnerId): winnerId is string => Boolean(winnerId));
  const entrants =
    completedMatch.bracket_round === 1
      ? [...firstRoundByeMemberIds(room), ...winners]
      : winners;

  if (entrants.length < 2) {
    return;
  }

  getDb().exec("BEGIN");
  try {
    for (const match of pairKnockoutWinners(entrants, nextRound)) {
      insertScheduledMatch(room, {
        roundIndex: match.roundIndex,
        sequenceIndex: match.roundIndex * 100 + match.positionIndex,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
        stage: "knockout",
        bracketRound: match.roundIndex,
        bracketPosition: match.positionIndex,
      });
    }

    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

function firstRoundByeMemberIds(room: RoomRow) {
  const seedMemberIds = getAll<{ member_id: string | null }>(
    `SELECT member_id
     FROM bracket_seeds
     WHERE room_id = ?
     ORDER BY seed_index ASC`,
    roomIdParam(room),
  )
    .map((seed) => seed.member_id)
    .filter((memberId): memberId is string => Boolean(memberId));

  if (seedMemberIds.length === 0) {
    return [];
  }

  return generateKnockoutFirstRound(seedMemberIds).byes.map(
    (bye) => bye.memberId,
  );
}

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

  const scoringRule = parseScoringRule(room);
  const sets = sanitizeDraftSets(input.sets, scoringRule);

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

export async function completeRoom(room: RoomRow) {
  assertRoomIsOpen(room);

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `UPDATE rooms
         SET phase = 'completed', status = 'completed', is_completed = 1, updated_at = ?
         WHERE code = ?`,
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "room.completed", { roomCode: room.code });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

export async function loadRoomSnapshot(roomCode: string, origin = "") {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const scoringRule = parseScoringRule(room);
  const members = getAll<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? ORDER BY sort_order ASC, created_at ASC, id ASC",
    roomIdParam(room),
  );
  const matches = loadMatchSnapshots(room);
  const memberIds = members.map((candidate) => candidate.id);
  const standings = calculateStandings(
    memberIds,
    standingInputsFromMatches(matches),
  );
  const groupLabels = [
    ...new Set(
      members
        .map((candidate) => candidate.group_label)
        .filter((label): label is string => Boolean(label)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const groups = groupLabels.map((label) => {
    const groupMembers = members.filter(
      (candidate) => candidate.group_label === label,
    );
    const groupMatches = matches.filter(
      (match) => match.stage === "group" && match.group_label === label,
    );

    return {
      label,
      members: groupMembers.map((candidate) => ({
        id: candidate.id,
        displayName: candidate.display_name,
      })),
      standings: calculateStandings(
        groupMembers.map((candidate) => candidate.id),
        standingInputsFromMatches(groupMatches),
      ),
    };
  });
  const bracketSeeds = getAll<{
    seed_index: number;
    member_id: string | null;
    display_name: string | null;
    source_label: string | null;
  }>(
    `SELECT bs.seed_index, bs.member_id, rm.display_name, bs.source_label
     FROM bracket_seeds bs
     LEFT JOIN room_members rm ON rm.id = bs.member_id
     WHERE bs.room_id = ?
     ORDER BY bs.seed_index ASC`,
    roomIdParam(room),
  );
  const snapshot = {
    room: {
      code: room.code,
      name: displayRoomName(room.name, room.created_at),
      shareUrl: `${origin.replace(/\/+$/, "")}/r/${room.code}`,
      maxPlayers: room.max_players,
      allowGuests: Boolean(room.allow_guests),
      autoApprove: Boolean(room.auto_approve),
      matchFormat: room.match_format,
      resultPolicy: room.result_policy,
      tournamentMode: room.tournament_mode,
      phase: room.phase,
      scoringRule,
      groupCount: room.group_count,
      knockoutQualifiersPerGroup: room.knockout_qualifiers_per_group,
      status: room.status,
      isCompleted: Boolean(room.is_completed),
    },
    members: members.map((candidate) => ({
      id: candidate.id,
      displayName: candidate.display_name,
      groupLabel: candidate.group_label,
      groupSeed: candidate.group_seed,
    })),
    matches,
    standings,
    groups,
    bracket: {
      seeds: bracketSeeds.map((seed) => ({
        seedIndex: seed.seed_index,
        memberId: seed.member_id,
        displayName: seed.display_name,
        sourceLabel: seed.source_label,
      })),
      matches: matches.filter((match) => match.stage === "knockout"),
    },
  } satisfies RoomSnapshot;

  return JSON.parse(JSON.stringify(snapshot)) as RoomSnapshot;
}
