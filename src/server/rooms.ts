import "server-only";

import { cookies } from "next/headers";
import { getAll, getDb, getOne, nowIso } from "./db";
import { base64UrlToUuidBytes, createOpaqueId, createRoomCode } from "./ids";
import { hashPassword, verifyPassword } from "./passwords";
import {
  calculateStandings,
  countSets,
  generateGroups,
  generateKnockoutFirstRound,
  generateRoundRobin,
  type MatchFormat,
  pairKnockoutWinners,
  type ResultPolicy,
  type ScoringRule,
  type SetScore,
  scoringRuleForFormat,
  selectGroupQualifiers,
  type TournamentMode,
  validateResult,
} from "./tournament";

export type RoomRow = {
  id: Uint8Array;
  code: string;
  name: string;
  max_players: number | null;
  allow_guests: number;
  auto_approve: number;
  match_format: MatchFormat;
  result_policy: ResultPolicy;
  tournament_mode: TournamentMode;
  phase: "setup" | "league" | "knockout" | "completed";
  scoring_rule_json: string;
  group_count: number;
  knockout_qualifiers_per_group: number;
  table_count: number;
  table_numbers_json: string;
  status: "setup" | "running" | "completed";
  is_completed: number;
  created_at: string;
  updated_at: string;
};

export type MemberRow = {
  id: string;
  room_id: Uint8Array;
  guest_token: string | null;
  display_name: string;
  password_hash: string | null;
  role: "owner" | "player";
  status: "pending" | "approved";
  group_label: string | null;
  group_seed: number | null;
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
  status: "scheduled" | "in_progress" | "completed" | "corrected";
  stage: "league" | "group" | "knockout";
  group_label: string | null;
  bracket_round: number | null;
  bracket_position: number | null;
  next_match_id: string | null;
  next_slot: "A" | "B" | null;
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

export type MatchDraftSnapshot = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt: number;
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
    tournamentMode: TournamentMode;
    phase: "setup" | "league" | "knockout" | "completed";
    scoringRule: ScoringRule;
    groupCount: number;
    knockoutQualifiersPerGroup: number;
    status: "setup" | "running" | "completed";
    isCompleted: boolean;
  };
  viewer: {
    memberId: string | null;
    isOwner: boolean;
  };
  members: Array<{
    id: string;
    displayName: string;
    role: "owner" | "player";
    status: "pending" | "approved";
    groupLabel: string | null;
    groupSeed: number | null;
  }>;
  matches: Array<
    MatchRow & {
      sets: SetScore[];
      submissions: SubmissionRow[];
      draft: MatchDraftSnapshot | null;
    }
  >;
  standings: ReturnType<typeof calculateStandings>;
  groups: Array<{
    label: string;
    members: Array<{
      id: string;
      displayName: string;
      status: "pending" | "approved";
    }>;
    standings: ReturnType<typeof calculateStandings>;
  }>;
  bracket: {
    seeds: Array<{
      seedIndex: number;
      memberId: string | null;
      displayName: string | null;
      sourceLabel: string | null;
    }>;
    matches: Array<
      MatchRow & {
        sets: SetScore[];
        submissions: SubmissionRow[];
        draft: MatchDraftSnapshot | null;
      }
    >;
  };
};

function displayRoomName(name: string, createdAt: string) {
  return name.trim() || defaultRoomName(new Date(createdAt));
}

function defaultRoomName(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `시합: ${month}/${day} ${hours}:${minutes}`;
}

function roomIdParam(room: RoomRow) {
  return Buffer.from(room.id);
}

function guestCookieName(roomCode: string) {
  return `ttscore_guest_${roomCode}`;
}

function parseScoringRule(room: RoomRow): ScoringRule {
  try {
    const parsed = JSON.parse(room.scoring_rule_json) as Partial<ScoringRule>;

    if (
      Number.isInteger(parsed.targetPoints) &&
      Number.isInteger(parsed.winBy) &&
      Number.isInteger(parsed.bestOfSets) &&
      (parsed.targetPoints ?? 0) > 0 &&
      (parsed.winBy ?? 0) > 0 &&
      (parsed.bestOfSets ?? 0) > 0 &&
      (parsed.bestOfSets ?? 0) % 2 === 1
    ) {
      return {
        targetPoints: parsed.targetPoints as number,
        winBy: parsed.winBy as number,
        bestOfSets: parsed.bestOfSets as number,
      };
    }
  } catch {
    // Ignore invalid persisted scoring config and fall back to format defaults.
  }

  return scoringRuleForFormat(room.match_format);
}

function isFinalMatchStatus(status: MatchRow["status"]) {
  return status === "completed" || status === "corrected";
}

function assertRoomIsOpen(room: RoomRow) {
  if (room.is_completed || room.phase === "completed") {
    throw new Error("종료된 방은 더 이상 변경할 수 없습니다.");
  }
}

function isRoomStarted(room: RoomRow) {
  return room.phase !== "setup" || room.status !== "setup";
}

function assertParticipantSetupOpen(room: RoomRow) {
  if (isRoomStarted(room)) {
    throw new Error("대진 생성 후에는 참가자 관리를 변경할 수 없습니다.");
  }
}

function logRoomEvent(room: RoomRow, type: string, payload: unknown) {
  getDb()
    .prepare(
      `INSERT INTO room_events (id, room_id, type, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      createOpaqueId(),
      roomIdParam(room),
      type,
      JSON.stringify(payload),
      nowIso(),
    );
}

export function getRoomByCode(roomCode: string) {
  return getOne<RoomRow>("SELECT * FROM rooms WHERE code = ?", roomCode);
}

export async function getViewerMember(room: RoomRow) {
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(guestCookieName(room.code))?.value;

  if (!guestToken) {
    return { user: null, member: null };
  }

  return {
    user: null,
    member:
      getOne<MemberRow>(
        "SELECT * FROM room_members WHERE room_id = ? AND guest_token = ?",
        roomIdParam(room),
        guestToken,
      ) ?? null,
  };
}

export async function logoutRoom(room: RoomRow) {
  const cookieStore = await cookies();
  cookieStore.delete(guestCookieName(room.code));
}

export async function createRoom(input: {
  ownerName: string;
  ownerPassword: string;
  name: string;
  maxPlayers: number | null;
  allowGuests: boolean;
  autoApprove: boolean;
  matchFormat: MatchFormat;
  resultPolicy: ResultPolicy;
  tournamentMode: TournamentMode;
  scoringRule: ScoringRule;
  groupCount: number;
  knockoutQualifiersPerGroup: number;
}) {
  const code = createRoomCode();
  const roomId = base64UrlToUuidBytes(code);
  const tableNumbers = ["1"];
  const now = nowIso();
  const roomName = input.name.trim() || defaultRoomName(new Date(now));
  const passwordHash = input.ownerPassword
    ? await hashPassword(input.ownerPassword)
    : null;
  const ownerMemberId = createOpaqueId();
  const ownerToken = createOpaqueId();

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `INSERT INTO rooms (
          id, code, name, max_players,
          allow_guests, auto_approve, match_format, result_policy,
          tournament_mode, phase, scoring_rule_json, group_count,
          knockout_qualifiers_per_group, table_count, table_numbers_json,
          status, is_completed, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'setup', ?, ?, ?, ?, ?, 'setup', 0, ?, ?)`,
      )
      .run(
        roomId,
        code,
        roomName,
        input.maxPlayers,
        input.allowGuests ? 1 : 0,
        input.autoApprove ? 1 : 0,
        input.matchFormat,
        input.resultPolicy,
        input.tournamentMode,
        JSON.stringify(input.scoringRule),
        input.groupCount,
        input.knockoutQualifiersPerGroup,
        tableNumbers.length,
        JSON.stringify(tableNumbers),
        now,
        now,
      );

    getDb()
      .prepare(
        `INSERT INTO room_members (
          id, room_id, guest_token, display_name, password_hash, role, status, created_at
        ) VALUES (?, ?, ?, ?, ?, 'owner', 'approved', ?)`,
      )
      .run(
        ownerMemberId,
        roomId,
        ownerToken,
        input.ownerName,
        passwordHash,
        now,
      );

    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }

  const cookieStore = await cookies();
  cookieStore.set(guestCookieName(code), ownerToken, {
    httpOnly: true,
    path: "/",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });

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

  if (room.is_completed || room.phase === "completed") {
    return { ok: false, message: "종료된 방은 더 이상 참가할 수 없습니다." };
  }

  if (!room.allow_guests) {
    return { ok: false, message: "이 방은 게스트 참가를 허용하지 않습니다." };
  }

  const cookieStore = await cookies();
  const cookieName = guestCookieName(room.code);
  const existingByName = getOne<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND display_name = ?
     ORDER BY created_at ASC`,
    roomIdParam(room),
    input.displayName,
  );
  const status = room.auto_approve ? "approved" : "pending";

  if (existingByName) {
    if (
      existingByName.password_hash &&
      !(await verifyPassword(input.password, existingByName.password_hash))
    ) {
      return { ok: false, message: "이름 또는 비밀번호를 확인해 주세요." };
    }

    const guestToken = existingByName.guest_token ?? createOpaqueId();
    const nextPasswordHash =
      !existingByName.password_hash && input.password
        ? await hashPassword(input.password)
        : existingByName.password_hash;

    getDb()
      .prepare(
        "UPDATE room_members SET guest_token = ?, password_hash = ?, status = ? WHERE id = ?",
      )
      .run(
        guestToken,
        nextPasswordHash,
        existingByName.status,
        existingByName.id,
      );
    cookieStore.set(cookieName, guestToken, {
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
    });

    return { ok: true, message: "" };
  }

  if (isRoomStarted(room)) {
    return {
      ok: false,
      message: "이미 시작된 경기방은 새로 참가할 수 없습니다.",
    };
  }

  const guestToken = createOpaqueId();
  const passwordHash = input.password
    ? await hashPassword(input.password)
    : null;

  getDb()
    .prepare(
      `INSERT INTO room_members (
        id, room_id, guest_token, display_name, password_hash, role, status, created_at
      ) VALUES (?, ?, ?, ?, ?, 'player', ?, ?)`,
    )
    .run(
      createOpaqueId(),
      roomIdParam(room),
      guestToken,
      input.displayName,
      passwordHash,
      status,
      nowIso(),
    );

  cookieStore.set(cookieName, guestToken, {
    httpOnly: true,
    path: "/",
    sameSite: "strict",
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
    tournamentMode: TournamentMode;
    scoringRule: ScoringRule;
    groupCount: number;
    knockoutQualifiersPerGroup: number;
  },
) {
  await assertOwner(room);
  assertRoomIsOpen(room);

  const matchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;
  const canChangeMatchSetup = !matchCount;
  const matchFormat = canChangeMatchSetup
    ? input.matchFormat
    : room.match_format;
  const tournamentMode = canChangeMatchSetup
    ? input.tournamentMode
    : room.tournament_mode;
  const scoringRuleJson = canChangeMatchSetup
    ? JSON.stringify(input.scoringRule)
    : room.scoring_rule_json;
  const groupCount = canChangeMatchSetup ? input.groupCount : room.group_count;
  const knockoutQualifiersPerGroup = canChangeMatchSetup
    ? input.knockoutQualifiersPerGroup
    : room.knockout_qualifiers_per_group;

  getDb()
    .prepare(
      `UPDATE rooms
       SET max_players = ?, allow_guests = ?, auto_approve = ?, match_format = ?,
           result_policy = ?, tournament_mode = ?, scoring_rule_json = ?,
           group_count = ?, knockout_qualifiers_per_group = ?, updated_at = ?
       WHERE code = ?`,
    )
    .run(
      input.maxPlayers,
      input.allowGuests ? 1 : 0,
      input.autoApprove ? 1 : 0,
      matchFormat,
      input.resultPolicy,
      tournamentMode,
      scoringRuleJson,
      groupCount,
      knockoutQualifiersPerGroup,
      nowIso(),
      room.code,
    );
}

export async function approveMember(room: RoomRow, memberId: string) {
  await assertOwner(room);
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);
  getDb()
    .prepare(
      "UPDATE room_members SET status = 'approved' WHERE room_id = ? AND id = ?",
    )
    .run(roomIdParam(room), memberId);
}

export async function deleteMember(room: RoomRow, memberId: string) {
  await assertOwner(room);
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const matchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;

  if (matchCount) {
    throw new Error("대진 생성 후에는 참가자를 삭제할 수 없습니다.");
  }

  const member = getOne<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? AND id = ?",
    roomIdParam(room),
    memberId,
  );

  if (!member) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }

  if (member.role === "owner") {
    throw new Error("방 운영자는 삭제할 수 없습니다.");
  }

  getDb()
    .prepare("DELETE FROM room_members WHERE room_id = ? AND id = ?")
    .run(roomIdParam(room), memberId);
  logRoomEvent(room, "member.deleted", { memberId });
}

export async function resetMemberPassword(room: RoomRow, memberId: string) {
  await assertOwner(room);
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const member = getOne<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? AND id = ?",
    roomIdParam(room),
    memberId,
  );

  if (!member) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }

  if (member.role === "owner") {
    throw new Error("운영자 비밀번호는 여기서 초기화할 수 없습니다.");
  }

  getDb()
    .prepare(
      "UPDATE room_members SET password_hash = NULL WHERE room_id = ? AND id = ?",
    )
    .run(roomIdParam(room), memberId);
  logRoomEvent(room, "member.password_reset", { memberId });
}

export async function assignMemberGroup(
  room: RoomRow,
  input: { memberId: string; groupLabel: string },
) {
  await assertOwner(room);
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const groupLabel = input.groupLabel.trim().toUpperCase();

  if (!/^[A-Z]$/.test(groupLabel)) {
    throw new Error("조 이름은 A-Z 한 글자로 입력해 주세요.");
  }

  getDb()
    .prepare(
      "UPDATE room_members SET group_label = ? WHERE room_id = ? AND id = ?",
    )
    .run(groupLabel, roomIdParam(room), input.memberId);
  logRoomEvent(room, "member.group_assigned", {
    memberId: input.memberId,
    groupLabel,
  });
}

export async function generateSchedule(room: RoomRow) {
  await assertOwner(room);
  assertRoomIsOpen(room);

  const existingMatchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;

  if (existingMatchCount) {
    throw new Error("이미 대진이 생성되었습니다.");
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

  if (room.tournament_mode === "single_elimination") {
    createSingleEliminationSchedule(room, members);
    return;
  }

  const groupAssignments =
    room.tournament_mode === "groups_knockout"
      ? [
          ...members
            .filter((member) => member.group_label)
            .map((member) => ({
              memberId: member.id,
              groupLabel: member.group_label as string,
              seed: member.group_seed ?? 1,
            })),
          ...generateGroups(
            members
              .filter((member) => !member.group_label)
              .map((member) => member.id),
            room.group_count,
          ),
        ]
      : [];
  const generated =
    room.tournament_mode === "groups_knockout"
      ? groupAssignments.flatMap((assignment) => {
          const groupMemberIds = groupAssignments
            .filter(
              (candidate) => candidate.groupLabel === assignment.groupLabel,
            )
            .map((candidate) => candidate.memberId);

          if (groupMemberIds[0] !== assignment.memberId) {
            return [];
          }

          return generateRoundRobin(groupMemberIds).map((match) => ({
            ...match,
            stage: "group" as const,
            groupLabel: assignment.groupLabel,
          }));
        })
      : generateRoundRobin(members.map((member) => member.id)).map((match) => ({
          ...match,
          stage: "league" as const,
          groupLabel: null,
        }));

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ?")
      .run(roomIdParam(room));
    getDb()
      .prepare("DELETE FROM bracket_seeds WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const assignment of groupAssignments) {
      getDb()
        .prepare(
          "UPDATE room_members SET group_label = ?, group_seed = ? WHERE room_id = ? AND id = ?",
        )
        .run(
          assignment.groupLabel,
          assignment.seed,
          roomIdParam(room),
          assignment.memberId,
        );
    }

    for (const match of generated) {
      getDb()
        .prepare(
          `INSERT INTO matches (
            id, room_id, round_index, sequence_index, player_a_member_id,
            player_b_member_id, table_number, status, winner_member_id,
            confirmed_submission_id, stage, group_label, bracket_round,
            bracket_position, next_match_id, next_slot, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'scheduled', NULL, NULL, ?, ?, NULL, NULL, NULL, NULL, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          match.roundIndex,
          match.sequenceIndex,
          match.playerAId,
          match.playerBId,
          match.stage,
          match.groupLabel,
          nowIso(),
          nowIso(),
        );
    }

    getDb()
      .prepare(
        "UPDATE rooms SET status = 'running', phase = 'league', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

function createSingleEliminationSchedule(room: RoomRow, members: MemberRow[]) {
  const bracket = generateKnockoutFirstRound(
    members.map((member) => member.id),
  );

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ?")
      .run(roomIdParam(room));
    getDb()
      .prepare("DELETE FROM bracket_seeds WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const [index, member] of members.entries()) {
      getDb()
        .prepare(
          `INSERT INTO bracket_seeds (
            id, room_id, seed_index, member_id, source_label, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          index + 1,
          member.id,
          `#${index + 1}`,
          nowIso(),
        );
    }

    for (const match of bracket.pairs) {
      getDb()
        .prepare(
          `INSERT INTO matches (
            id, room_id, round_index, sequence_index, player_a_member_id,
            player_b_member_id, table_number, status, winner_member_id,
            confirmed_submission_id, stage, group_label, bracket_round,
            bracket_position, next_match_id, next_slot, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'scheduled', NULL, NULL, 'knockout', NULL, ?, ?, NULL, NULL, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          match.roundIndex,
          match.positionIndex,
          match.playerAId,
          match.playerBId,
          match.roundIndex,
          match.positionIndex,
          nowIso(),
          nowIso(),
        );
    }

    getDb()
      .prepare(
        "UPDATE rooms SET status = 'running', phase = 'knockout', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "knockout.created", {
      seedMemberIds: members.map((member) => member.id),
      byes: bracket.byes,
    });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

export async function createKnockoutBracket(room: RoomRow) {
  await assertOwner(room);
  assertRoomIsOpen(room);

  if (room.tournament_mode !== "groups_knockout") {
    throw new Error("조별 리그 방에서만 본선을 생성할 수 있습니다.");
  }

  const members = getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND status = 'approved' AND group_label IS NOT NULL
     ORDER BY group_label ASC, group_seed ASC, created_at ASC`,
    roomIdParam(room),
  );
  const matches = getMatches(room).filter((match) => match.stage === "group");

  if (members.length < 2) {
    throw new Error("본선 생성에는 조 배정된 참가자가 2명 이상 필요합니다.");
  }

  if (matches.some((match) => !isFinalMatchStatus(match.status))) {
    throw new Error("조별 리그 경기를 모두 완료한 뒤 본선을 생성해 주세요.");
  }

  const groupLabels = [...new Set(members.map((member) => member.group_label))]
    .filter((label): label is string => Boolean(label))
    .sort((a, b) => a.localeCompare(b));
  const groupStandings = groupLabels.map((groupLabel) => {
    const groupMembers = members
      .filter((member) => member.group_label === groupLabel)
      .map((member) => member.id);
    const groupMatches = matches.filter(
      (match) => match.group_label === groupLabel,
    );

    return {
      groupLabel,
      standings: calculateStandings(
        groupMembers,
        groupMatches.map((match) => ({
          playerAId: match.player_a_member_id,
          playerBId: match.player_b_member_id,
          winnerId: match.winner_member_id,
          sets: getMatchSets(match.id),
        })),
      ),
    };
  });
  const qualifiers = selectGroupQualifiers(
    groupStandings,
    room.knockout_qualifiers_per_group,
  );

  if (qualifiers.length < 2) {
    throw new Error("본선 진출자가 2명 이상 필요합니다.");
  }

  const bracket = generateKnockoutFirstRound(
    qualifiers.map((qualifier) => qualifier.memberId),
  );

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ? AND stage = 'knockout'")
      .run(roomIdParam(room));
    getDb()
      .prepare("DELETE FROM bracket_seeds WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const qualifier of qualifiers) {
      getDb()
        .prepare(
          `INSERT INTO bracket_seeds (
            id, room_id, seed_index, member_id, source_label, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          qualifier.seedIndex,
          qualifier.memberId,
          `${qualifier.groupLabel}${qualifier.groupRank}`,
          nowIso(),
        );
    }

    for (const match of bracket.pairs) {
      getDb()
        .prepare(
          `INSERT INTO matches (
            id, room_id, round_index, sequence_index, player_a_member_id,
            player_b_member_id, table_number, status, winner_member_id,
            confirmed_submission_id, stage, group_label, bracket_round,
            bracket_position, next_match_id, next_slot, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'scheduled', NULL, NULL, 'knockout', NULL, ?, ?, NULL, NULL, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          match.roundIndex,
          10_000 + match.positionIndex,
          match.playerAId,
          match.playerBId,
          match.roundIndex,
          match.positionIndex,
          nowIso(),
          nowIso(),
        );
    }

    getDb()
      .prepare(
        "UPDATE rooms SET phase = 'knockout', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "knockout.created", {
      qualifiers,
      bracketSize: bracket.bracketSize,
      byes: bracket.byes,
    });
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
    .slice(0, 9)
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

function sanitizeDraftSets(sets: SetScore[], scoringRule: ScoringRule) {
  return sets
    .slice(0, scoringRule.bestOfSets)
    .map((set) => ({
      playerAScore: clampDraftScore(set.playerAScore),
      playerBScore: clampDraftScore(set.playerBScore),
    }))
    .filter(
      (set) =>
        Number.isFinite(set.playerAScore) && Number.isFinite(set.playerBScore),
    );
}

function clampDraftScore(value: unknown) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(99, Math.max(0, numberValue));
}

function clampDraftIndex(value: unknown, setCount: number) {
  const numberValue = Number.parseInt(String(value ?? 0), 10);

  if (!Number.isFinite(numberValue)) {
    return 0;
  }

  return Math.min(Math.max(0, setCount - 1), Math.max(0, numberValue));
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
      getDb()
        .prepare(
          `INSERT INTO matches (
            id, room_id, round_index, sequence_index, player_a_member_id,
            player_b_member_id, table_number, status, winner_member_id,
            confirmed_submission_id, stage, group_label, bracket_round,
            bracket_position, next_match_id, next_slot, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'scheduled', NULL, NULL, 'knockout', NULL, ?, ?, NULL, NULL, ?, ?)`,
        )
        .run(
          createOpaqueId(),
          roomIdParam(room),
          match.roundIndex,
          match.roundIndex * 100 + match.positionIndex,
          match.playerAId,
          match.playerBId,
          match.roundIndex,
          match.positionIndex,
          nowIso(),
          nowIso(),
        );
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
  const { member } = await getViewerMember(room);
  assertRoomIsOpen(room);

  if (!member || member.status !== "approved") {
    throw new Error("승인된 참가자만 결과를 입력할 수 있습니다.");
  }

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  if (isFinalMatchStatus(match.status)) {
    throw new Error("이미 완료된 경기입니다.");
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
    confirmSubmission(room, submission, match);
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
      confirmSubmission(room, submission, match);
    }
  }
}

export async function saveMatchDraft(
  room: RoomRow,
  input: {
    matchId: string;
    activeSetIndex: number;
    sets: SetScore[];
  },
) {
  const { member } = await getViewerMember(room);
  assertRoomIsOpen(room);

  if (!member || member.status !== "approved") {
    throw new Error("승인된 참가자만 진행 점수를 입력할 수 있습니다.");
  }

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  if (isFinalMatchStatus(match.status)) {
    return null;
  }

  const isPlayer =
    member.id === match.player_a_member_id ||
    member.id === match.player_b_member_id;
  const isOwner = member.role === "owner";

  if (!isPlayer && !isOwner) {
    throw new Error(
      "해당 경기 참가자 또는 관리자만 진행 점수를 입력할 수 있습니다.",
    );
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
        member.id,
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
  const { member } = await getViewerMember(room);
  assertRoomIsOpen(room);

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

  if (room.result_policy === "admin" && !isOwner) {
    throw new Error("관리자만 결과를 확정할 수 있습니다.");
  }

  if (!isOwner && !isOpponent) {
    throw new Error("상대 참가자 또는 관리자만 결과를 확정할 수 있습니다.");
  }

  confirmSubmission(room, submission, match);
}

export async function correctResult(
  room: RoomRow,
  input: { matchId: string; sets: SetScore[] },
) {
  await assertOwner(room);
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
  await assertOwner(room);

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

function getMatchSets(matchId: string) {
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

function getMatchDraft(roomCode: string, matchId: string) {
  const draft = getOne<{
    active_set_index: number;
    sets_json: string;
    updated_at: string;
  }>(
    `SELECT active_set_index, sets_json, updated_at
     FROM match_drafts
     WHERE match_id = ?`,
    matchId,
  );

  if (!draft) {
    return null;
  }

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

export async function loadRoomSnapshot(roomCode: string, origin = "") {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const { member } = await getViewerMember(room);
  const scoringRule = parseScoringRule(room);
  const members = getAll<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? ORDER BY role ASC, created_at ASC",
    roomIdParam(room),
  );
  const matches = getMatches(room).map((match) => {
    const sets = getMatchSets(match.id);
    const submissions = getAll<SubmissionRow>(
      `SELECT rs.*, rm.display_name AS submitter_name
       FROM result_submissions rs
       JOIN room_members rm ON rm.id = rs.submitted_by_member_id
       WHERE rs.match_id = ?
       ORDER BY rs.created_at DESC`,
      match.id,
    );

    return {
      ...match,
      sets,
      submissions,
      draft: getMatchDraft(room.code, match.id),
    };
  });
  const approvedMemberIds = members
    .filter((candidate) => candidate.status === "approved")
    .map((candidate) => candidate.id);
  const standings = calculateStandings(
    approvedMemberIds,
    matches
      .filter((match) => isFinalMatchStatus(match.status))
      .map((match) => ({
        playerAId: match.player_a_member_id,
        playerBId: match.player_b_member_id,
        winnerId: match.winner_member_id,
        sets: match.sets,
      })),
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
        status: candidate.status,
      })),
      standings: calculateStandings(
        groupMembers
          .filter((candidate) => candidate.status === "approved")
          .map((candidate) => candidate.id),
        groupMatches
          .filter((match) => isFinalMatchStatus(match.status))
          .map((match) => ({
            playerAId: match.player_a_member_id,
            playerBId: match.player_b_member_id,
            winnerId: match.winner_member_id,
            sets: match.sets,
          })),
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
    viewer: {
      memberId: member?.id ?? null,
      isOwner: member?.role === "owner",
    },
    members: members.map((candidate) => ({
      id: candidate.id,
      displayName: candidate.display_name,
      role: candidate.role,
      status: candidate.status,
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
