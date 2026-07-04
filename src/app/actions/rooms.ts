"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertRateLimit } from "@/server/rate-limit";
import { broadcastRoom } from "@/server/realtime";
import {
  approveMember,
  assignMemberGroup,
  completeRoom,
  confirmResult,
  correctResult,
  createKnockoutBracket,
  createRoom,
  deleteMember,
  generateSchedule,
  getRoomByCode,
  joinRoom,
  logoutRoom,
  parseSetScores,
  resetMemberPassword,
  saveMatchDraft,
  submitResult,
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
const maxMemberPasswordLength = 128;
const maxGroupCount = 16;
const maxQualifiersPerGroup = 16;
const maxTargetPoints = 99;
const maxBestOfSets = 9;
const maxSetsTextLength = 200;
const roomCodePattern = /^[A-Za-z0-9_-]{22}$/;
const matchIdPattern = /^[0-9a-f-]{36}$/i;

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
  return String(formData.get(name) ?? "").slice(0, maxMemberPasswordLength);
}

function readMatchFormat(formData: FormData) {
  const value = String(formData.get("matchFormat") ?? "FT2");

  if (value === "FT1") {
    return "FT1";
  }

  return value === "FT3" ? "FT3" : "FT2";
}

function readTournamentMode(formData: FormData): TournamentMode {
  const directMode = String(formData.get("tournamentMode") ?? "");

  if (
    directMode === "round_robin" ||
    directMode === "single_elimination" ||
    directMode === "groups_knockout"
  ) {
    return directMode;
  }

  if (formData.get("hasQualifier") === "yes") {
    return "groups_knockout";
  }

  return formData.get("finalMode") === "single_elimination"
    ? "single_elimination"
    : "round_robin";
}

function readResultPolicy(formData: FormData): ResultPolicy {
  const value = String(formData.get("resultPolicy") ?? "latest");

  if (value === "confirm" || value === "admin") {
    return value;
  }

  return "latest";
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
    winBy: preset.winBy,
    bestOfSets: bestOfSets % 2 === 1 ? bestOfSets : preset.bestOfSets,
  };
}

async function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });

  revalidatePath(`/r/${roomCode}`);
}

function revalidateMatchInputPath(roomCode: string, formData: FormData) {
  const matchIndex = String(formData.get("matchIndex") ?? "");

  if (/^[1-9]\d*$/.test(matchIndex)) {
    revalidatePath(`/r/${roomCode}/m/${matchIndex}`);
  }
}

export async function createRoomAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const rateLimitMessage = await checkRateLimit("room:create", {
    max: 20,
    windowMs: 60 * 60 * 1000,
  });

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  const name = sanitizeShortText(formData.get("name"), maxRoomNameLength);
  const ownerName = sanitizeShortText(
    formData.get("ownerName"),
    maxDisplayNameLength,
  );
  const ownerPassword = readPassword(formData, "ownerPassword");
  const matchFormat = readMatchFormat(formData);
  const hasQualifier = formData.get("hasQualifier") === "yes";
  const finalMode = String(formData.get("finalMode") ?? "round_robin");

  if (ownerName.length < 2) {
    return { message: "내 이름을 2자 이상 입력해 주세요." };
  }

  if (ownerPassword && ownerPassword.length < 4) {
    return { message: "운영 비밀번호를 4자 이상 입력해 주세요." };
  }

  if (hasQualifier && finalMode !== "single_elimination") {
    return {
      message: "예선이 있으면 본선 방식은 싱글 엘리미네이션을 선택해 주세요.",
    };
  }

  const code = await createRoom({
    ownerName,
    ownerPassword,
    name,
    maxPlayers: null,
    allowGuests: true,
    autoApprove: true,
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

export async function logoutRoomAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");

  if (!roomCodePattern.test(roomCode)) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await logoutRoom(room);
  revalidatePath(`/r/${roomCode}`);
  redirect(`/r/${roomCode}`);
}

export async function updateSettingsAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const matchFormat = readMatchFormat(formData);

  await updateRoomSettings(room, {
    maxPlayers: null,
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

export async function deleteMemberAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await deleteMember(room, String(formData.get("memberId") ?? ""));
  await refreshRoom(roomCode);
}

export async function resetMemberPasswordAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await resetMemberPassword(room, String(formData.get("memberId") ?? ""));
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
  revalidateMatchInputPath(roomCode, formData);
}

export async function saveMatchDraftAction(input: {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
}) {
  const roomCode = String(input.roomCode ?? "");

  if (!roomCodePattern.test(roomCode)) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  if (!matchIdPattern.test(String(input.matchId ?? ""))) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const draft = await saveMatchDraft(room, {
    matchId: String(input.matchId),
    activeSetIndex: Number.parseInt(String(input.activeSetIndex ?? 0), 10),
    sets: Array.isArray(input.sets) ? input.sets : [],
  });

  if (draft) {
    broadcastRoom(roomCode, "room:match-draft", draft);
  }

  revalidatePath(`/r/${roomCode}`);
  return draft;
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
  revalidateMatchInputPath(roomCode, formData);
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
