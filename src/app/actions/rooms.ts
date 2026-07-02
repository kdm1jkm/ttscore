"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { broadcastRoom } from "@/server/realtime";
import {
  approveMember,
  assignNextTables,
  confirmResult,
  createRoom,
  generateSchedule,
  getRoomByCode,
  joinRoom,
  loadRoomSnapshot,
  parseSetScores,
  submitResult,
  updateRoomSettings,
} from "@/server/rooms";
import type { MatchFormat, ResultPolicy } from "@/server/tournament";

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

  if (name.length < 2) {
    return { message: "방 이름을 2자 이상 입력해 주세요." };
  }

  const maxPlayersRaw = Number.parseInt(
    String(formData.get("maxPlayers") ?? ""),
    10,
  );
  const code = await createRoom({
    creatorUserId: user.id,
    creatorName: user.display_name,
    name,
    password: String(formData.get("password") ?? ""),
    maxPlayers: Number.isFinite(maxPlayersRaw) ? maxPlayersRaw : null,
    allowGuests: readBoolean(formData, "allowGuests"),
    autoApprove: readBoolean(formData, "autoApprove"),
    matchFormat: String(formData.get("matchFormat") ?? "FT2") as MatchFormat,
    resultPolicy: String(
      formData.get("resultPolicy") ?? "confirm",
    ) as ResultPolicy,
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

  await updateRoomSettings(room, {
    maxPlayers: Number.isFinite(maxPlayersRaw) ? maxPlayersRaw : null,
    allowGuests: readBoolean(formData, "allowGuests"),
    autoApprove: readBoolean(formData, "autoApprove"),
    matchFormat: String(formData.get("matchFormat") ?? "FT2") as MatchFormat,
    resultPolicy: String(
      formData.get("resultPolicy") ?? "confirm",
    ) as ResultPolicy,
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

export async function generateScheduleAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await generateSchedule(room);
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

export async function assignNextTablesAction(formData: FormData) {
  const roomCode = String(formData.get("roomCode") ?? "");
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  await assignNextTables(room);
  await refreshRoom(roomCode);
}
