import "server-only";

import { cookies } from "next/headers";
import { getCurrentUser, hashPassword, verifyPassword } from "./auth";
import { getAll, getDb, getOne, nowIso } from "./db";
import { buildExternalUrl } from "./external-url";
import { base64UrlToUuidBytes, createOpaqueId, createRoomCode } from "./ids";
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
  creator_user_id: string;
  name: string;
  password_hash: string | null;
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
  user_id: string | null;
  guest_token: string | null;
  display_name: string;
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

export type RoomSnapshot = {
  room: {
    code: string;
    name: string;
    shareUrl: string;
    publicShareUrl: string;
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
    tableCount: number;
    tableNumbers: string[];
    status: "setup" | "running" | "completed";
    hasPassword: boolean;
    isCompleted: boolean;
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
    groupLabel: string | null;
    groupSeed: number | null;
  }>;
  matches: Array<
    MatchRow & {
      sets: SetScore[];
      submissions: SubmissionRow[];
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
      }
    >;
  };
  nextForViewer: MatchRow | null;
  assignable: Array<{ matchId: string; tableNumber: string }>;
};

export type PublicRoomSnapshot = {
  room: {
    code: string;
    name: string;
    publicShareUrl: string;
    tournamentMode: TournamentMode;
    phase: "setup" | "league" | "knockout" | "completed";
    tableNumbers: string[];
    isCompleted: boolean;
  };
  members: Array<{
    displayName: string;
    status: "pending" | "approved";
    groupLabel: string | null;
  }>;
  matches: PublicMatchSnapshot[];
  standings: PublicStandingSnapshot[];
  groups: Array<{
    label: string;
    members: Array<{ displayName: string; status: "pending" | "approved" }>;
    standings: PublicStandingSnapshot[];
  }>;
  bracket: {
    seeds: Array<{
      seedIndex: number;
      displayName: string | null;
      sourceLabel: string | null;
    }>;
    matches: PublicMatchSnapshot[];
  };
};

export type PublicMatchSnapshot = {
  key: string;
  roundIndex: number;
  sequenceIndex: number;
  stage: MatchRow["stage"];
  groupLabel: string | null;
  bracketRound: number | null;
  bracketPosition: number | null;
  tableNumber: string | null;
  status: MatchRow["status"];
  playerAName: string;
  playerBName: string;
  sets: SetScore[];
};

export type PublicStandingSnapshot = {
  displayName: string;
  played: number;
  wins: number;
  losses: number;
  setDiff: number;
  pointDiff: number;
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

export function listRoomsForUser(userId: string) {
  return getAll<RoomRow>(
    `SELECT * FROM rooms
     WHERE creator_user_id = ?
     ORDER BY updated_at DESC, created_at DESC`,
    userId,
  ).map((room) => ({
    code: room.code,
    name: displayRoomName(room.name),
    shareUrl: buildExternalUrl(`/r/${room.code}`),
    publicShareUrl: buildExternalUrl(`/r/${room.code}/public`),
    tournamentMode: room.tournament_mode,
    phase: room.phase,
    status: room.status,
    isCompleted: Boolean(room.is_completed),
    updatedAt: room.updated_at,
    createdAt: room.created_at,
  }));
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
  tournamentMode: TournamentMode;
  scoringRule: ScoringRule;
  groupCount: number;
  knockoutQualifiersPerGroup: number;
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
          tournament_mode, phase, scoring_rule_json, group_count,
          knockout_qualifiers_per_group, table_count, table_numbers_json,
          status, is_completed, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'setup', ?, ?, ?, ?, ?, 'setup', 0, ?, ?)`,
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

  if (room.is_completed || room.phase === "completed") {
    return { ok: false, message: "종료된 방은 더 이상 참가할 수 없습니다." };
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
    tableNumbers: string[];
  },
) {
  await assertOwner(room);
  assertRoomIsOpen(room);

  const tableNumbers =
    input.tableNumbers.length > 0 ? input.tableNumbers : ["1"];
  getDb()
    .prepare(
      `UPDATE rooms
       SET max_players = ?, allow_guests = ?, auto_approve = ?, match_format = ?,
           result_policy = ?, tournament_mode = ?, scoring_rule_json = ?,
           group_count = ?, knockout_qualifiers_per_group = ?, table_count = ?,
           table_numbers_json = ?, updated_at = ?
       WHERE code = ?`,
    )
    .run(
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
      nowIso(),
      room.code,
    );
}

export async function approveMember(room: RoomRow, memberId: string) {
  await assertOwner(room);
  assertRoomIsOpen(room);
  getDb()
    .prepare(
      "UPDATE room_members SET status = 'approved' WHERE room_id = ? AND id = ?",
    )
    .run(roomIdParam(room), memberId);
}

export async function updateMember(
  room: RoomRow,
  input: { memberId: string; displayName: string },
) {
  await assertOwner(room);
  assertRoomIsOpen(room);

  if (input.displayName.trim().length < 2) {
    throw new Error("표시 이름을 2자 이상 입력해 주세요.");
  }

  getDb()
    .prepare(
      "UPDATE room_members SET display_name = ? WHERE room_id = ? AND id = ?",
    )
    .run(input.displayName.trim(), roomIdParam(room), input.memberId);
}

export async function assignMemberGroup(
  room: RoomRow,
  input: { memberId: string; groupLabel: string },
) {
  await assertOwner(room);
  assertRoomIsOpen(room);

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

  const existingCompleted = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ? AND status IN ('completed', 'corrected')",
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

  if (winners.length < 2) {
    return;
  }

  getDb().exec("BEGIN");
  try {
    for (const match of pairKnockoutWinners(winners, nextRound)) {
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

export async function assignNextTables(room: RoomRow) {
  await assertOwner(room);
  assertRoomIsOpen(room);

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

export async function loadRoomSnapshot(roomCode: string) {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const { user, member } = await getViewerMember(room);
  const tableNumbers = parseTableNumbers(room);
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

    return { ...match, sets, submissions };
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
            !isFinalMatchStatus(match.status) &&
            (match.player_a_member_id === member.id ||
              match.player_b_member_id === member.id),
        ) ?? null);

  const snapshot = {
    room: {
      code: room.code,
      name: displayRoomName(room.name),
      shareUrl: buildExternalUrl(`/r/${room.code}`),
      publicShareUrl: buildExternalUrl(`/r/${room.code}/public`),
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
      tableCount: room.table_count,
      tableNumbers,
      status: room.status,
      hasPassword: Boolean(room.password_hash),
      isCompleted: Boolean(room.is_completed),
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
    nextForViewer,
    assignable,
  } satisfies RoomSnapshot;

  return JSON.parse(JSON.stringify(snapshot)) as RoomSnapshot;
}

export async function loadPublicRoomSnapshot(roomCode: string) {
  const snapshot = await loadRoomSnapshot(roomCode);

  if (!snapshot) {
    return null;
  }

  const membersById = new Map(
    snapshot.members.map((member) => [member.id, member]),
  );

  return {
    room: {
      code: snapshot.room.code,
      name: snapshot.room.name,
      publicShareUrl: snapshot.room.publicShareUrl,
      tournamentMode: snapshot.room.tournamentMode,
      phase: snapshot.room.phase,
      tableNumbers: snapshot.room.tableNumbers,
      isCompleted: snapshot.room.isCompleted,
    },
    members: snapshot.members
      .filter((member) => member.status === "approved")
      .map((member) => ({
        displayName: member.displayName,
        status: member.status,
        groupLabel: member.groupLabel,
      })),
    matches: snapshot.matches.map(publicMatch),
    standings: snapshot.standings.map((standing) =>
      publicStanding(standing, membersById),
    ),
    groups: snapshot.groups.map((group) => ({
      label: group.label,
      members: group.members
        .filter((member) => member.status === "approved")
        .map((member) => ({
          displayName: member.displayName,
          status: member.status,
        })),
      standings: group.standings.map((standing) =>
        publicStanding(standing, membersById),
      ),
    })),
    bracket: {
      seeds: snapshot.bracket.seeds.map((seed) => ({
        seedIndex: seed.seedIndex,
        displayName: seed.displayName,
        sourceLabel: seed.sourceLabel,
      })),
      matches: snapshot.bracket.matches.map(publicMatch),
    },
  } satisfies PublicRoomSnapshot;
}

function publicMatch(
  match: RoomSnapshot["matches"][number],
): PublicMatchSnapshot {
  return {
    key: [
      match.stage,
      match.group_label ?? "all",
      match.bracket_round ?? match.round_index,
      match.bracket_position ?? match.sequence_index,
      match.player_a_name,
      match.player_b_name,
    ].join(":"),
    roundIndex: match.round_index,
    sequenceIndex: match.sequence_index,
    stage: match.stage,
    groupLabel: match.group_label,
    bracketRound: match.bracket_round,
    bracketPosition: match.bracket_position,
    tableNumber: match.table_number,
    status: match.status,
    playerAName: match.player_a_name,
    playerBName: match.player_b_name,
    sets: match.sets,
  };
}

function publicStanding(
  standing: RoomSnapshot["standings"][number],
  membersById: Map<string, RoomSnapshot["members"][number]>,
): PublicStandingSnapshot {
  return {
    displayName:
      membersById.get(standing.memberId)?.displayName ?? "알 수 없음",
    played: standing.played,
    wins: standing.wins,
    losses: standing.losses,
    setDiff: standing.setDiff,
    pointDiff: standing.pointDiff,
  };
}
