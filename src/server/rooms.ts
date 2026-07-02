import "server-only";

import { cookies } from "next/headers";
import { getCurrentUser, hashPassword, verifyPassword } from "./auth";
import { getAll, getDb, getOne, nowIso } from "./db";
import { buildExternalUrl } from "./external-url";
import { base64UrlToUuidBytes, createOpaqueId, createRoomCode } from "./ids";
import {
  calculateStandings,
  countSets,
  generateRoundRobin,
  type MatchFormat,
  type ResultPolicy,
  type SetScore,
  validateResult,
} from "./tournament";

export type RoomRow = {
  id: Uint8Array;
  code: string;
  creator_user_id: string;
  name: string;
  password_hash: string | null;
  max_players: number | null;
  allow_guests: number;
  auto_approve: number;
  match_format: MatchFormat;
  result_policy: ResultPolicy;
  table_count: number;
  table_numbers_json: string;
  status: "setup" | "running";
  created_at: string;
  updated_at: string;
};

export type MemberRow = {
  id: string;
  room_id: Uint8Array;
  user_id: string | null;
  guest_token: string | null;
  display_name: string;
  role: "owner" | "player";
  status: "pending" | "approved";
  created_at: string;
};

export type MatchRow = {
  id: string;
  room_id: Uint8Array;
  round_index: number;
  sequence_index: number;
  player_a_member_id: string;
  player_b_member_id: string;
  table_number: string | null;
  status: "scheduled" | "in_progress" | "completed";
  winner_member_id: string | null;
  confirmed_submission_id: string | null;
  created_at: string;
  updated_at: string;
  player_a_name: string;
  player_b_name: string;
};

export type SubmissionRow = {
  id: string;
  match_id: string;
  submitted_by_member_id: string;
  player_a_sets: number;
  player_b_sets: number;
  sets_json: string;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
  submitter_name: string;
};

export type RoomSnapshot = {
  room: {
    code: string;
    name: string;
    shareUrl: string;
    maxPlayers: number | null;
    allowGuests: boolean;
    autoApprove: boolean;
    matchFormat: MatchFormat;
    resultPolicy: ResultPolicy;
    tableCount: number;
    tableNumbers: string[];
    status: "setup" | "running";
    hasPassword: boolean;
  };
  viewer: {
    userId: string | null;
    memberId: string | null;
    isOwner: boolean;
  };
  members: Array<{
    id: string;
    displayName: string;
    role: "owner" | "player";
    status: "pending" | "approved";
  }>;
  matches: Array<
    MatchRow & {
      sets: SetScore[];
      submissions: SubmissionRow[];
    }
  >;
  standings: ReturnType<typeof calculateStandings>;
  nextForViewer: MatchRow | null;
  assignable: Array<{ matchId: string; tableNumber: string }>;
};

const DEFAULT_ROOM_NAME = "탁구 경기방";

function displayRoomName(name: string) {
  return name.trim() || DEFAULT_ROOM_NAME;
}

function roomIdParam(room: RoomRow) {
  return Buffer.from(room.id);
}

function guestCookieName(roomCode: string) {
  return `ttscore_guest_${roomCode}`;
}

function parseTableNumbers(room: RoomRow) {
  try {
    const parsed = JSON.parse(room.table_numbers_json);
    if (
      Array.isArray(parsed) &&
      parsed.every((value) => typeof value === "string")
    ) {
      return parsed;
    }
  } catch {
    // Ignore invalid persisted table config and fall back to generated numbers.
  }

  return Array.from({ length: room.table_count }, (_, index) =>
    String(index + 1),
  );
}

export function getRoomByCode(roomCode: string) {
  return getOne<RoomRow>("SELECT * FROM rooms WHERE code = ?", roomCode);
}

export async function getViewerMember(room: RoomRow) {
  const user = await getCurrentUser();

  if (user) {
    const member = getOne<MemberRow>(
      "SELECT * FROM room_members WHERE room_id = ? AND user_id = ?",
      roomIdParam(room),
      user.id,
    );

    if (member) {
      return { user, member };
    }
  }

  const cookieStore = await cookies();
  const guestToken = cookieStore.get(guestCookieName(room.code))?.value;

  if (!guestToken) {
    return { user, member: null };
  }

  return {
    user,
    member:
      getOne<MemberRow>(
        "SELECT * FROM room_members WHERE room_id = ? AND guest_token = ?",
        roomIdParam(room),
        guestToken,
      ) ?? null,
  };
}

export async function createRoom(input: {
  creatorUserId: string;
  creatorName: string;
  name: string;
  password: string;
  maxPlayers: number | null;
  allowGuests: boolean;
  autoApprove: boolean;
  matchFormat: MatchFormat;
  resultPolicy: ResultPolicy;
  tableNumbers: string[];
}) {
  const code = createRoomCode();
  const roomId = base64UrlToUuidBytes(code);
  const tableNumbers =
    input.tableNumbers.length > 0 ? input.tableNumbers : ["1"];
  const now = nowIso();
  const passwordHash = input.password
    ? await hashPassword(input.password)
    : null;
  const ownerMemberId = createOpaqueId();

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `INSERT INTO rooms (
          id, code, creator_user_id, name, password_hash, max_players,
          allow_guests, auto_approve, match_format, result_policy,
          table_count, table_numbers_json, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'setup', ?, ?)`,
      )
      .run(
        roomId,
        code,
        input.creatorUserId,
        input.name,
        passwordHash,
        input.maxPlayers,
        input.allowGuests ? 1 : 0,
        input.autoApprove ? 1 : 0,
        input.matchFormat,
        input.resultPolicy,
        tableNumbers.length,
        JSON.stringify(tableNumbers),
        now,
        now,
      );

    getDb()
      .prepare(
        `INSERT INTO room_members (
          id, room_id, user_id, guest_token, display_name, role, status, created_at
        ) VALUES (?, ?, ?, NULL, ?, 'owner', 'approved', ?)`,
      )
      .run(ownerMemberId, roomId, input.creatorUserId, input.creatorName, now);

    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }

  return code;
}

export async function joinRoom(input: {
  roomCode: string;
  displayName: string;
  password: string;
}) {
  const room = getRoomByCode(input.roomCode);

  if (!room) {
    return { ok: false, message: "방을 찾을 수 없습니다." };
  }

  if (!room.allow_guests) {
    return { ok: false, message: "이 방은 게스트 참가를 허용하지 않습니다." };
  }

  if (
    room.password_hash &&
    !(await verifyPassword(input.password, room.password_hash))
  ) {
    return { ok: false, message: "방 비밀번호를 확인해 주세요." };
  }

  const approvedCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM room_members WHERE room_id = ? AND status = 'approved'",
    roomIdParam(room),
  )?.count;

  if (room.max_players && approvedCount && approvedCount >= room.max_players) {
    return { ok: false, message: "참가 가능 인원이 모두 찼습니다." };
  }

  const cookieStore = await cookies();
  const cookieName = guestCookieName(room.code);
  const guestToken = cookieStore.get(cookieName)?.value ?? createOpaqueId();
  const existing = getOne<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? AND guest_token = ?",
    roomIdParam(room),
    guestToken,
  );
  const status = room.auto_approve ? "approved" : "pending";

  if (existing) {
    getDb()
      .prepare(
        "UPDATE room_members SET display_name = ?, status = ? WHERE id = ?",
      )
      .run(input.displayName, status, existing.id);
  } else {
    getDb()
      .prepare(
        `INSERT INTO room_members (
          id, room_id, user_id, guest_token, display_name, role, status, created_at
        ) VALUES (?, ?, NULL, ?, ?, 'player', ?, ?)`,
      )
      .run(
        createOpaqueId(),
        roomIdParam(room),
        guestToken,
        input.displayName,
        status,
        nowIso(),
      );
  }

  cookieStore.set(cookieName, guestToken, {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return { ok: true, message: "" };
}

export async function assertOwner(room: RoomRow) {
  const { member } = await getViewerMember(room);

  if (!member || member.role !== "owner") {
    throw new Error("방 관리자만 실행할 수 있습니다.");
  }

  return member;
}

export async function updateRoomSettings(
  room: RoomRow,
  input: {
    maxPlayers: number | null;
    allowGuests: boolean;
    autoApprove: boolean;
    matchFormat: MatchFormat;
    resultPolicy: ResultPolicy;
    tableNumbers: string[];
  },
) {
  await assertOwner(room);

  const tableNumbers =
    input.tableNumbers.length > 0 ? input.tableNumbers : ["1"];
  getDb()
    .prepare(
      `UPDATE rooms
       SET max_players = ?, allow_guests = ?, auto_approve = ?, match_format = ?,
           result_policy = ?, table_count = ?, table_numbers_json = ?, updated_at = ?
       WHERE code = ?`,
    )
    .run(
      input.maxPlayers,
      input.allowGuests ? 1 : 0,
      input.autoApprove ? 1 : 0,
      input.matchFormat,
      input.resultPolicy,
      tableNumbers.length,
      JSON.stringify(tableNumbers),
      nowIso(),
      room.code,
    );
}

export async function approveMember(room: RoomRow, memberId: string) {
  await assertOwner(room);
  getDb()
    .prepare(
      "UPDATE room_members SET status = 'approved' WHERE room_id = ? AND id = ?",
    )
    .run(roomIdParam(room), memberId);
}

export async function generateSchedule(room: RoomRow) {
  await assertOwner(room);

  const existingCompleted = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ? AND status = 'completed'",
    roomIdParam(room),
  )?.count;

  if (existingCompleted) {
    throw new Error("완료된 경기가 있어 대진을 다시 생성할 수 없습니다.");
  }

  const members = getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND status = 'approved'
     ORDER BY created_at ASC`,
    roomIdParam(room),
  );

  if (members.length < 2) {
    throw new Error("승인된 참가자가 2명 이상 필요합니다.");
  }

  const generated = generateRoundRobin(members.map((member) => member.id));

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const match of generated) {
      getDb()
        .prepare(
          `INSERT INTO matches (
            id, room_id, round_index, sequence_index, player_a_member_id,
            player_b_member_id, table_number, status, winner_member_id,
            confirmed_submission_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'scheduled', NULL, NULL, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          match.roundIndex,
          match.sequenceIndex,
          match.playerAId,
          match.playerBId,
          nowIso(),
          nowIso(),
        );
    }

    getDb()
      .prepare(
        "UPDATE rooms SET status = 'running', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

export function parseSetScores(value: string) {
  return value
    .split(/[\n,;]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [left, right] = line.split(/\D+/).filter(Boolean);
      return {
        playerAScore: Number.parseInt(left ?? "", 10),
        playerBScore: Number.parseInt(right ?? "", 10),
      };
    })
    .filter(
      (set) =>
        Number.isFinite(set.playerAScore) && Number.isFinite(set.playerBScore),
    );
}

function setsEqual(left: SetScore[], right: SetScore[]) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function winnerFromSets(match: MatchRow, sets: SetScore[]) {
  const counts = countSets(sets);
  return counts.playerASets > counts.playerBSets
    ? match.player_a_member_id
    : match.player_b_member_id;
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

function confirmSubmission(submission: SubmissionRow, match: MatchRow) {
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

export async function submitResult(
  room: RoomRow,
  input: {
    matchId: string;
    sets: SetScore[];
  },
) {
  const { member } = await getViewerMember(room);

  if (!member || member.status !== "approved") {
    throw new Error("승인된 참가자만 결과를 입력할 수 있습니다.");
  }

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  const isPlayer =
    member.id === match.player_a_member_id ||
    member.id === match.player_b_member_id;
  const isOwner = member.role === "owner";

  if (!isPlayer && !isOwner) {
    throw new Error(
      "해당 경기 참가자 또는 관리자만 결과를 입력할 수 있습니다.",
    );
  }

  const validation = validateResult(room.match_format, input.sets);

  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const setCounts = countSets(input.sets);
  const submission: SubmissionRow = {
    id: createOpaqueId(),
    match_id: match.id,
    submitted_by_member_id: member.id,
    player_a_sets: setCounts.playerASets,
    player_b_sets: setCounts.playerBSets,
    sets_json: JSON.stringify(input.sets),
    status: "pending",
    created_at: nowIso(),
    submitter_name: member.display_name,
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

  if (room.result_policy === "latest" || isOwner) {
    confirmSubmission(submission, match);
    return;
  }

  if (room.result_policy === "confirm") {
    const pending = getAll<SubmissionRow & { submitter_name: string }>(
      `SELECT rs.*, rm.display_name AS submitter_name
       FROM result_submissions rs
       JOIN room_members rm ON rm.id = rs.submitted_by_member_id
       WHERE rs.match_id = ? AND rs.status = 'pending' AND rs.id <> ?
       ORDER BY rs.created_at DESC`,
      match.id,
      submission.id,
    );
    const matching = pending.find(
      (candidate) =>
        candidate.submitted_by_member_id !== member.id &&
        setsEqual(JSON.parse(candidate.sets_json) as SetScore[], input.sets),
    );

    if (matching) {
      confirmSubmission(submission, match);
    }
  }
}

export async function confirmResult(room: RoomRow, submissionId: string) {
  const { member } = await getViewerMember(room);

  if (!member || member.status !== "approved") {
    throw new Error("승인된 참가자만 결과를 확정할 수 있습니다.");
  }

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

  const isOpponent =
    member.id !== submission.submitted_by_member_id &&
    (member.id === match.player_a_member_id ||
      member.id === match.player_b_member_id);
  const isOwner = member.role === "owner";

  if (!isOwner && !isOpponent) {
    throw new Error("상대 참가자 또는 관리자만 결과를 확정할 수 있습니다.");
  }

  confirmSubmission(submission, match);
}

export async function assignNextTables(room: RoomRow) {
  await assertOwner(room);

  const tableNumbers = parseTableNumbers(room);
  const matches = getMatches(room);
  const busyTables = new Set(
    matches
      .filter((match) => match.status === "in_progress" && match.table_number)
      .map((match) => match.table_number as string),
  );
  const busyMembers = new Set(
    matches
      .filter((match) => match.status === "in_progress")
      .flatMap((match) => [match.player_a_member_id, match.player_b_member_id]),
  );
  const freeTables = tableNumbers.filter((table) => !busyTables.has(table));
  const assignable = matches
    .filter(
      (match) =>
        match.status === "scheduled" &&
        !busyMembers.has(match.player_a_member_id) &&
        !busyMembers.has(match.player_b_member_id),
    )
    .slice(0, freeTables.length);

  assignable.forEach((match, index) => {
    getDb()
      .prepare(
        "UPDATE matches SET status = 'in_progress', table_number = ?, updated_at = ? WHERE id = ?",
      )
      .run(freeTables[index], nowIso(), match.id);
  });
}

function getMatch(room: RoomRow, matchId: string) {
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

function getMatches(room: RoomRow) {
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

export async function loadRoomSnapshot(roomCode: string) {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const { user, member } = await getViewerMember(room);
  const tableNumbers = parseTableNumbers(room);
  const members = getAll<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? ORDER BY role ASC, created_at ASC",
    roomIdParam(room),
  );
  const matches = getMatches(room).map((match) => {
    const sets = getAll<{
      player_a_score: number;
      player_b_score: number;
    }>(
      `SELECT player_a_score, player_b_score
       FROM match_sets
       WHERE match_id = ?
       ORDER BY set_index ASC`,
      match.id,
    ).map((set) => ({
      playerAScore: set.player_a_score,
      playerBScore: set.player_b_score,
    }));
    const submissions = getAll<SubmissionRow>(
      `SELECT rs.*, rm.display_name AS submitter_name
       FROM result_submissions rs
       JOIN room_members rm ON rm.id = rs.submitted_by_member_id
       WHERE rs.match_id = ?
       ORDER BY rs.created_at DESC`,
      match.id,
    );

    return { ...match, sets, submissions };
  });
  const approvedMemberIds = members
    .filter((candidate) => candidate.status === "approved")
    .map((candidate) => candidate.id);
  const standings = calculateStandings(
    approvedMemberIds,
    matches.map((match) => ({
      playerAId: match.player_a_member_id,
      playerBId: match.player_b_member_id,
      winnerId: match.winner_member_id,
      sets: match.sets,
    })),
  );
  const activeMatches = matches.filter(
    (match) => match.status === "in_progress",
  );
  const busyMembers = new Set(
    activeMatches.flatMap((match) => [
      match.player_a_member_id,
      match.player_b_member_id,
    ]),
  );
  const busyTables = new Set(
    activeMatches
      .filter((match) => match.table_number)
      .map((match) => match.table_number as string),
  );
  const freeTables = tableNumbers.filter((table) => !busyTables.has(table));
  const assignable = matches
    .filter(
      (match) =>
        match.status === "scheduled" &&
        !busyMembers.has(match.player_a_member_id) &&
        !busyMembers.has(match.player_b_member_id),
    )
    .slice(0, freeTables.length)
    .map((match, index) => ({
      matchId: match.id,
      tableNumber: freeTables[index],
    }));
  const nextForViewer =
    member === null
      ? null
      : (matches.find(
          (match) =>
            match.status !== "completed" &&
            (match.player_a_member_id === member.id ||
              match.player_b_member_id === member.id),
        ) ?? null);

  return {
    room: {
      code: room.code,
      name: displayRoomName(room.name),
      shareUrl: buildExternalUrl(`/r/${room.code}`),
      maxPlayers: room.max_players,
      allowGuests: Boolean(room.allow_guests),
      autoApprove: Boolean(room.auto_approve),
      matchFormat: room.match_format,
      resultPolicy: room.result_policy,
      tableCount: room.table_count,
      tableNumbers,
      status: room.status,
      hasPassword: Boolean(room.password_hash),
    },
    viewer: {
      userId: user?.id ?? null,
      memberId: member?.id ?? null,
      isOwner: member?.role === "owner",
    },
    members: members.map((candidate) => ({
      id: candidate.id,
      displayName: candidate.display_name,
      role: candidate.role,
      status: candidate.status,
    })),
    matches,
    standings,
    nextForViewer,
    assignable,
  } satisfies RoomSnapshot;
}
