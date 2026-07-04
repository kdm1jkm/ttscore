"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertRateLimit } from "@/server/rate-limit";
import { broadcastRoom } from "@/server/realtime";
import {
  addMember,
  completeRoom,
  confirmResult,
  correctResult,
  createKnockoutBracket,
  createRoom,
  deleteMember,
  generateSchedule,
  getRoomByCode,
  moveMember,
  parseSetScores,
  type RoomRow,
  saveMatchDraft,
  submitResult,
  updateRoomSettings,
} from "@/server/rooms";
import {
  matchIdPattern,
  type RoomFormState,
  readBoolean,
  readDisplayName,
  readRoomCode,
  readRoomName,
  readRoomSettings,
  readSetsText,
  roomCodePattern,
} from "./room-form";

export type { RoomFormState } from "./room-form";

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

async function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });

  revalidatePath(`/r/${roomCode}`);
}

function requireRoom(roomCode: string) {
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  return room;
}

async function mutateRoom(
  formData: FormData,
  mutation: (room: RoomRow, roomCode: string) => Promise<void> | void,
  options: { revalidateMatchInput?: boolean } = {},
) {
  const roomCode = readRoomCode(formData);

  await mutation(requireRoom(roomCode), roomCode);
  await refreshRoom(roomCode);

  if (options.revalidateMatchInput) {
    revalidateMatchInputPath(roomCode, formData);
  }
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

  const name = readRoomName(formData);
  const settings = readRoomSettings(formData);

  const code = await createRoom({
    name,
    maxPlayers: null,
    allowGuests: true,
    autoApprove: true,
    ...settings,
  });

  redirect(`/r/${code}`);
}

export async function addMemberAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const roomCode = readRoomCode(formData);
  const displayName = readDisplayName(formData);

  if (!roomCodePattern.test(roomCode)) {
    return { message: "방을 찾을 수 없습니다." };
  }

  const ipRateLimitMessage = await checkRateLimit("member:add", {
    max: 30,
    windowMs: 10 * 60 * 1000,
  });
  const roomRateLimitMessage = await checkRateLimit("member:add-room", {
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
    return { message: "참가자 이름을 2자 이상 입력해 주세요." };
  }

  const room = getRoomByCode(roomCode);

  if (!room) {
    return { message: "방을 찾을 수 없습니다." };
  }

  try {
    await addMember(room, displayName);
  } catch (error) {
    return {
      message:
        error instanceof Error ? error.message : "참가자를 추가할 수 없습니다.",
    };
  }

  await refreshRoom(roomCode);
  return { message: "" };
}

export async function updateSettingsAction(formData: FormData) {
  await mutateRoom(formData, (room) =>
    updateRoomSettings(room, {
      maxPlayers: null,
      allowGuests: readBoolean(formData, "allowGuests"),
      autoApprove: readBoolean(formData, "autoApprove"),
      ...readRoomSettings(formData),
    }),
  );
}

export async function deleteMemberAction(formData: FormData) {
  await mutateRoom(formData, (room) =>
    deleteMember(room, String(formData.get("memberId") ?? "")),
  );
}

export async function moveMemberAction(formData: FormData) {
  const direction = formData.get("direction") === "down" ? "down" : "up";

  await mutateRoom(formData, (room) =>
    moveMember(room, String(formData.get("memberId") ?? ""), direction),
  );
}

export async function generateScheduleAction(formData: FormData) {
  await mutateRoom(formData, generateSchedule);
}

export async function createKnockoutBracketAction(formData: FormData) {
  await mutateRoom(formData, createKnockoutBracket);
}

export async function submitResultAction(formData: FormData) {
  await mutateRoom(
    formData,
    (room) =>
      submitResult(room, {
        matchId: String(formData.get("matchId") ?? ""),
        sets: parseSetScores(readSetsText(formData)),
      }),
    { revalidateMatchInput: true },
  );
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
  await mutateRoom(formData, (room) =>
    confirmResult(room, String(formData.get("submissionId") ?? "")),
  );
}

export async function correctResultAction(formData: FormData) {
  await mutateRoom(
    formData,
    (room) =>
      correctResult(room, {
        matchId: String(formData.get("matchId") ?? ""),
        sets: parseSetScores(readSetsText(formData)),
      }),
    { revalidateMatchInput: true },
  );
}

export async function completeRoomAction(formData: FormData) {
  await mutateRoom(formData, completeRoom);
}
