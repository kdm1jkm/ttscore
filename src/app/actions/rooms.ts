"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { broadcastRoom } from "@/server/realtime";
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
  loadRoomSnapshot,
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

function readBoolean(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

function readTableNumbers(formData: FormData) {
  const explicit = String(formData.get("tableNumbers") ?? "")
    .split(/[,\n]+/)
    .map((value) => value.trim())
    .filter(Boolean);

  if (explicit.length > 0) {
    return explicit;
  }

  const tableCount = Number.parseInt(
    String(formData.get("tableCount") ?? "1"),
    10,
  );
  return Array.from({ length: Math.max(1, tableCount) }, (_, index) =>
    String(index + 1),
  );
}

function readPositiveInt(formData: FormData, name: string, fallback: number) {
  const value = Number.parseInt(String(formData.get(name) ?? ""), 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function readMatchFormat(formData: FormData) {
  const value = String(formData.get("matchFormat") ?? "FT2");
  return value === "FT3" ? "FT3" : "FT2";
}

function readTournamentMode(formData: FormData): TournamentMode {
  return formData.get("tournamentMode") === "groups_knockout"
    ? "groups_knockout"
    : "round_robin";
}

function readScoringRule(
  formData: FormData,
  matchFormat: MatchFormat,
): ScoringRule {
  const preset = scoringRuleForFormat(matchFormat);
  const bestOfSets = readPositiveInt(formData, "bestOfSets", preset.bestOfSets);

  return {
    targetPoints: readPositiveInt(
      formData,
      "targetPoints",
      preset.targetPoints,
    ),
    winBy: readPositiveInt(formData, "winBy", preset.winBy),
    bestOfSets: bestOfSets % 2 === 1 ? bestOfSets : preset.bestOfSets,
  };
}

async function refreshRoom(roomCode: string) {
  const snapshot = await loadRoomSnapshot(roomCode);

  if (snapshot) {
    broadcastRoom(roomCode, "room:update", snapshot);
  }

  revalidatePath(`/r/${roomCode}`);
}

export async function createRoomAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const name = String(formData.get("name") ?? "").trim();
  const maxPlayersRaw = Number.parseInt(
    String(formData.get("maxPlayers") ?? ""),
    10,
  );
  const matchFormat = readMatchFormat(formData);
  const code = await createRoom({
    creatorUserId: user.id,
    creatorName: user.display_name,
    name,
    password: String(formData.get("password") ?? ""),
    maxPlayers: Number.isFinite(maxPlayersRaw) ? maxPlayersRaw : null,
    allowGuests: readBoolean(formData, "allowGuests"),
    autoApprove: readBoolean(formData, "autoApprove"),
    matchFormat,
    resultPolicy: String(
      formData.get("resultPolicy") ?? "confirm",
    ) as ResultPolicy,
    tournamentMode: readTournamentMode(formData),
    scoringRule: readScoringRule(formData, matchFormat),
    groupCount: readPositiveInt(formData, "groupCount", 2),
    knockoutQualifiersPerGroup: readPositiveInt(
      formData,
      "knockoutQualifiersPerGroup",
      2,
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
  const displayName = String(formData.get("displayName") ?? "").trim();

  if (displayName.length < 2) {
    return { message: "표시 이름을 2자 이상 입력해 주세요." };
  }

  const result = await joinRoom({
    roomCode,
    displayName,
    password: String(formData.get("password") ?? ""),
  });

  if (!result.ok) {
    return { message: result.message };
  }

  await refreshRoom(roomCode);
  return { message: "" };
}

export async function updateSettingsAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const maxPlayersRaw = Number.parseInt(
    String(formData.get("maxPlayers") ?? ""),
    10,
  );
  const matchFormat = readMatchFormat(formData);

  await updateRoomSettings(room, {
    maxPlayers: Number.isFinite(maxPlayersRaw) ? maxPlayersRaw : null,
    allowGuests: readBoolean(formData, "allowGuests"),
    autoApprove: readBoolean(formData, "autoApprove"),
    matchFormat,
    resultPolicy: String(
      formData.get("resultPolicy") ?? "confirm",
    ) as ResultPolicy,
    tournamentMode: readTournamentMode(formData),
    scoringRule: readScoringRule(formData, matchFormat),
    groupCount: readPositiveInt(formData, "groupCount", 2),
    knockoutQualifiersPerGroup: readPositiveInt(
      formData,
      "knockoutQualifiersPerGroup",
      2,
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
    displayName: String(formData.get("displayName") ?? ""),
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
    sets: parseSetScores(String(formData.get("sets") ?? "")),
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
    sets: parseSetScores(String(formData.get("sets") ?? "")),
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
