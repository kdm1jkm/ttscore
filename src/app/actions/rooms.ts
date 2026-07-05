"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertRateLimit } from "@/server/rate-limit";
import { broadcastRoom } from "@/server/realtime";
import {
  addMember,
  changeMatchDraftScore,
  completeRoom,
  createRoom,
  deleteMember,
  generateSchedule,
  getRoomByCode,
  moveMember,
  type RoomRow,
  saveMatchDraft,
  shuffleMembers,
  updateRoomSettings,
} from "@/server/rooms";
import {
  matchIdPattern,
  type RoomFormState,
  readDisplayName,
  readRoomCode,
  readRoomName,
  readRoomSettings,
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

async function assertMatchWriteRateLimit(roomCode: string, matchId: string) {
  const message =
    (await checkRateLimit("match:write", {
      max: 600,
      windowMs: 60_000,
    })) ??
    (await checkRateLimit("match:write-room", {
      max: 1800,
      windowMs: 60_000,
      key: `${roomCode}:${matchId}`,
    }));

  if (message) {
    throw new Error(message);
  }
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
) {
  const roomCode = readRoomCode(formData);

  await mutation(requireRoom(roomCode), roomCode);
  await refreshRoom(roomCode);
}

function readScheduleVariant(formData: FormData) {
  const value = Number.parseInt(
    String(formData.get("scheduleVariant") ?? 0),
    10,
  );

  return Number.isFinite(value) && value >= 0 ? value : 0;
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

export async function shuffleMembersAction(formData: FormData) {
  await mutateRoom(formData, shuffleMembers);
}

export async function generateScheduleAction(formData: FormData) {
  await mutateRoom(formData, (room) =>
    generateSchedule(room, {
      scheduleVariant: readScheduleVariant(formData),
    }),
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

  await assertMatchWriteRateLimit(roomCode, String(input.matchId));

  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const saved = await saveMatchDraft(room, {
    matchId: String(input.matchId),
    activeSetIndex: Number.parseInt(String(input.activeSetIndex ?? 0), 10),
    sets: Array.isArray(input.sets) ? input.sets : [],
  });

  publishMatchDraftSave(roomCode, saved);

  revalidatePath(`/r/${roomCode}`);
  return saved;
}

export async function changeMatchDraftScoreAction(input: {
  delta?: number;
  matchId: string;
  player: "A" | "B";
  roomCode: string;
  score?: number;
  setIndex: number;
}) {
  const roomCode = String(input.roomCode ?? "");

  if (!roomCodePattern.test(roomCode)) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  if (!matchIdPattern.test(String(input.matchId ?? ""))) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  await assertMatchWriteRateLimit(roomCode, String(input.matchId));

  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  const player = input.player === "B" ? "B" : "A";
  const saved = await changeMatchDraftScore(room, {
    delta:
      typeof input.delta === "number" && Number.isFinite(input.delta)
        ? input.delta
        : undefined,
    matchId: String(input.matchId),
    player,
    score:
      typeof input.score === "number" && Number.isFinite(input.score)
        ? input.score
        : undefined,
    setIndex: Number.parseInt(String(input.setIndex ?? 0), 10),
  });

  publishMatchDraftSave(roomCode, saved);

  revalidatePath(`/r/${roomCode}`);
  return saved;
}

function publishMatchDraftSave(
  roomCode: string,
  saved: Awaited<ReturnType<typeof saveMatchDraft>>,
) {
  if (saved.kind === "draft") {
    broadcastRoom(roomCode, "room:match-draft", saved.draft);
    if (saved.refreshRoom) {
      broadcastRoom(roomCode, "room:refresh", { roomCode });
    }
  } else {
    if (saved.kind === "final") {
      broadcastRoom(roomCode, "room:match-draft", saved.draft);
    }
    broadcastRoom(roomCode, "room:match-draft-clear", {
      roomCode,
      matchId: saved.matchId,
    });
    if (saved.kind === "final" || saved.refreshRoom) {
      broadcastRoom(roomCode, "room:refresh", { roomCode });
    }
  }
}

export async function completeRoomAction(formData: FormData) {
  await mutateRoom(formData, completeRoom);
}
