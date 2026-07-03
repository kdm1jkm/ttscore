"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { assertRateLimit } from "@/server/rate-limit";
import { broadcastPublicRoom, broadcastRoom } from "@/server/realtime";
import {
  approveMember,
  assignMemberGroup,
  assignNextTables,
  completeRoom,
  confirmResult,
  correctResult,
  createKnockoutBracket,
  createRoom,
  generateSchedule,
  getRoomByCode,
  joinRoom,
  loadPublicRoomSnapshot,
  parseSetScores,
  submitResult,
  updateMember,
  updateRoomSettings,
} from "@/server/rooms";
import {
  type MatchFormat,
  type ResultPolicy,
  type ScoringRule,
  scoringRuleForFormat,
  type TournamentMode,
} from "@/server/tournament";

export type RoomFormState = {
  message: string;
};

const maxRoomNameLength = 80;
const maxDisplayNameLength = 40;
const maxRoomPasswordLength = 128;
const maxTables = 32;
const maxTableNameLength = 12;
const maxGroupCount = 16;
const maxQualifiersPerGroup = 16;
const maxTargetPoints = 99;
const maxWinBy = 10;
const maxBestOfSets = 9;
const maxSetsTextLength = 200;
const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;

async function checkRateLimit(
  scope: string,
  options: { max: number; windowMs: number; key?: string },
) {
  try {
    await assertRateLimit(scope, options);
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
}

function readBoolean(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

function readTableNumbers(formData: FormData) {
  const explicit = String(formData.get("tableNumbers") ?? "")
    .split(/[,\n]+/)
    .map((value) => sanitizeShortText(value, maxTableNameLength))
    .filter(Boolean);

  if (explicit.length > 0) {
    return explicit.slice(0, maxTables);
  }

  const tableCount = readBoundedInt(formData, "tableCount", 1, 1, maxTables);
  return Array.from({ length: tableCount }, (_, index) => String(index + 1));
}

function readBoundedInt(
  formData: FormData,
  name: string,
  fallback: number,
  min: number,
  max: number,
) {
  const value = Number.parseInt(String(formData.get(name) ?? ""), 10);

  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, value));
}

function sanitizeShortText(value: unknown, maxLength: number) {
  return String(value ?? "")
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim()
    .slice(0, maxLength);
}

function readPassword(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").slice(0, maxRoomPasswordLength);
}

function readMatchFormat(formData: FormData) {
  const value = String(formData.get("matchFormat") ?? "FT2");

  if (value === "FT1") {
    return "FT1";
  }

  return value === "FT3" ? "FT3" : "FT2";
}

function readTournamentMode(formData: FormData): TournamentMode {
  return formData.get("tournamentMode") === "groups_knockout"
    ? "groups_knockout"
    : "round_robin";
}

function readResultPolicy(formData: FormData): ResultPolicy {
  const value = String(formData.get("resultPolicy") ?? "confirm");

  if (value === "latest" || value === "admin") {
    return value;
  }

  return "confirm";
}

function readScoringRule(
  formData: FormData,
  matchFormat: MatchFormat,
): ScoringRule {
  const preset = scoringRuleForFormat(matchFormat);
  const bestOfSets = readBoundedInt(
    formData,
    "bestOfSets",
    preset.bestOfSets,
    1,
    maxBestOfSets,
  );

  return {
    targetPoints: readBoundedInt(
      formData,
      "targetPoints",
      preset.targetPoints,
      1,
      maxTargetPoints,
    ),
    winBy: readBoundedInt(formData, "winBy", preset.winBy, 1, maxWinBy),
    bestOfSets: bestOfSets % 2 === 1 ? bestOfSets : preset.bestOfSets,
  };
}

async function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });

  const publicSnapshot = await loadPublicRoomSnapshot(roomCode);

  if (publicSnapshot) {
    broadcastPublicRoom(roomCode, "room:public-update", publicSnapshot);
  }

  revalidatePath(`/r/${roomCode}`);
  revalidatePath(`/r/${roomCode}/public`);
}

export async function createRoomAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const rateLimitMessage = await checkRateLimit("room:create", {
    max: 20,
    windowMs: 60 * 60 * 1000,
    key: user.id,
  });

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  const name = sanitizeShortText(formData.get("name"), maxRoomNameLength);
  const maxPlayersRaw = readBoundedInt(formData, "maxPlayers", 0, 0, 512);
  const matchFormat = readMatchFormat(formData);
  const code = await createRoom({
    creatorUserId: user.id,
    creatorName: user.display_name,
    name,
    password: readPassword(formData, "password"),
    maxPlayers: maxPlayersRaw > 0 ? maxPlayersRaw : null,
    allowGuests: readBoolean(formData, "allowGuests"),
    autoApprove: readBoolean(formData, "autoApprove"),
    matchFormat,
    resultPolicy: readResultPolicy(formData),
    tournamentMode: readTournamentMode(formData),
    scoringRule: readScoringRule(formData, matchFormat),
    groupCount: readBoundedInt(formData, "groupCount", 2, 1, maxGroupCount),
    knockoutQualifiersPerGroup: readBoundedInt(
      formData,
      "knockoutQualifiersPerGroup",
      2,
      1,
      maxQualifiersPerGroup,
    ),
    tableNumbers: readTableNumbers(formData),
  });

  redirect(`/r/${code}`);
}

export async function joinRoomAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const roomCode = String(formData.get("roomCode") ?? "");
  const displayName = sanitizeShortText(
    formData.get("displayName"),
    maxDisplayNameLength,
  );

  if (!roomCodePattern.test(roomCode)) {
    return { message: "방을 찾을 수 없습니다." };
  }

  const ipRateLimitMessage = await checkRateLimit("room:join", {
    max: 30,
    windowMs: 10 * 60 * 1000,
  });
  const roomRateLimitMessage = await checkRateLimit("room:join-code", {
    max: 60,
    windowMs: 10 * 60 * 1000,
    key: roomCode,
  });

  if (ipRateLimitMessage || roomRateLimitMessage) {
    return {
      message:
        ipRateLimitMessage ??
        roomRateLimitMessage ??
        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  if (displayName.length < 2) {
    return { message: "표시 이름을 2자 이상 입력해 주세요." };
  }

  const result = await joinRoom({
    roomCode,
    displayName,
    password: readPassword(formData, "password"),
  });

  if (!result.ok) {
    return { message: result.message };
  }

  await refreshRoom(roomCode);
  redirect(`/r/${roomCode}`);
}

export async function updateSettingsAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const maxPlayersRaw = readBoundedInt(formData, "maxPlayers", 0, 0, 512);
  const matchFormat = readMatchFormat(formData);

  await updateRoomSettings(room, {
    maxPlayers: maxPlayersRaw > 0 ? maxPlayersRaw : null,
    allowGuests: readBoolean(formData, "allowGuests"),
    autoApprove: readBoolean(formData, "autoApprove"),
    matchFormat,
    resultPolicy: readResultPolicy(formData),
    tournamentMode: readTournamentMode(formData),
    scoringRule: readScoringRule(formData, matchFormat),
    groupCount: readBoundedInt(formData, "groupCount", 2, 1, maxGroupCount),
    knockoutQualifiersPerGroup: readBoundedInt(
      formData,
      "knockoutQualifiersPerGroup",
      2,
      1,
      maxQualifiersPerGroup,
    ),
    tableNumbers: readTableNumbers(formData),
  });
  await refreshRoom(roomCode);
}

export async function approveMemberAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await approveMember(room, String(formData.get("memberId") ?? ""));
  await refreshRoom(roomCode);
}

export async function updateMemberAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await updateMember(room, {
    memberId: String(formData.get("memberId") ?? ""),
    displayName: sanitizeShortText(
      formData.get("displayName"),
      maxDisplayNameLength,
    ),
  });
  await refreshRoom(roomCode);
}

export async function assignMemberGroupAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await assignMemberGroup(room, {
    memberId: String(formData.get("memberId") ?? ""),
    groupLabel: String(formData.get("groupLabel") ?? ""),
  });
  await refreshRoom(roomCode);
}

export async function generateScheduleAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await generateSchedule(room);
  await refreshRoom(roomCode);
}

export async function createKnockoutBracketAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await createKnockoutBracket(room);
  await refreshRoom(roomCode);
}

export async function submitResultAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await submitResult(room, {
    matchId: String(formData.get("matchId") ?? ""),
    sets: parseSetScores(
      String(formData.get("sets") ?? "").slice(0, maxSetsTextLength),
    ),
  });
  await refreshRoom(roomCode);
}

export async function confirmResultAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await confirmResult(room, String(formData.get("submissionId") ?? ""));
  await refreshRoom(roomCode);
}

export async function correctResultAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await correctResult(room, {
    matchId: String(formData.get("matchId") ?? ""),
    sets: parseSetScores(
      String(formData.get("sets") ?? "").slice(0, maxSetsTextLength),
    ),
  });
  await refreshRoom(roomCode);
}

export async function assignNextTablesAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await assignNextTables(room);
  await refreshRoom(roomCode);
}

export async function completeRoomAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await completeRoom(room);
  await refreshRoom(roomCode);
}
