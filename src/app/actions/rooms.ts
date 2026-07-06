"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuidV7String } from "@/server/ids";
import { broadcastRoom } from "@/server/realtime";
import type { DraftScoreChange } from "@/server/room-scoring";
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
import type { SetScore } from "@/server/tournament";
import {
  type RoomFormState,
  readDisplayName,
  readRoomCode,
  readRoomName,
  readRoomSettings,
  roomCodePattern,
} from "./room-form";
import {
  assertMatchWriteRateLimit,
  checkAddMemberRateLimit,
  checkRoomCreateRateLimit,
} from "./room-rate-limits";

export type { RoomFormState } from "./room-form";

type SaveMatchDraftInput = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
};

type ChangeMatchDraftScoreInput = DraftScoreChange & {
  matchId: string;
  roomCode: string;
};

function requireRoom(roomCode: string) {
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  return room;
}

function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });
  revalidateRoom(roomCode);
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
    revalidateRoom(roomCode);
    return;
  }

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
  revalidateRoom(roomCode);
}

function revalidateRoom(roomCode: string) {
  revalidatePath(`/r/${roomCode}`);
}

async function mutateRoom(
  formData: FormData,
  mutation: (room: RoomRow, roomCode: string) => Promise<void> | void,
) {
  const roomCode = readRoomCode(formData);

  await mutation(requireRoom(roomCode), roomCode);
  await refreshRoom(roomCode);
}

async function mutateMatchDraft(
  input: { matchId: string; roomCode: string },
  mutation: (
    room: RoomRow,
  ) => Promise<Awaited<ReturnType<typeof saveMatchDraft>>>,
) {
  await assertMatchWriteRateLimit(input.roomCode, input.matchId);

  const saved = await mutation(requireRoom(input.roomCode));

  publishMatchDraftSave(input.roomCode, saved);
  return saved;
}

function readScheduleVariant(formData: FormData) {
  const value = Number.parseInt(
    String(formData.get("scheduleVariant") ?? 0),
    10,
  );

  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function readSaveMatchDraftInput(input: SaveMatchDraftInput) {
  const base = readMatchWriteInput(input);

  return {
    ...base,
    activeSetIndex: Number.parseInt(String(input.activeSetIndex ?? 0), 10),
    sets: Array.isArray(input.sets) ? input.sets : [],
  };
}

function readChangeMatchDraftScoreInput(input: ChangeMatchDraftScoreInput) {
  const base = readMatchWriteInput(input);

  return {
    ...base,
    delta: finiteNumberOrUndefined(input.delta),
    player: input.player === "B" ? ("B" as const) : ("A" as const),
    score: finiteNumberOrUndefined(input.score),
    setIndex: Number.parseInt(String(input.setIndex ?? 0), 10),
  };
}

function readMatchWriteInput(input: { matchId: string; roomCode: string }) {
  const roomCode = String(input.roomCode ?? "");
  const matchId = String(input.matchId ?? "");

  if (!roomCodePattern.test(roomCode)) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  if (!isUuidV7String(matchId)) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  return { matchId, roomCode };
}

function finiteNumberOrUndefined(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

export async function createRoomAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const rateLimitMessage = await checkRoomCreateRateLimit();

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

  const rateLimitMessage = await checkAddMemberRateLimit(roomCode);

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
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

export async function saveMatchDraftAction(input: SaveMatchDraftInput) {
  const draftInput = readSaveMatchDraftInput(input);

  return mutateMatchDraft(draftInput, (room) =>
    saveMatchDraft(room, {
      activeSetIndex: draftInput.activeSetIndex,
      matchId: draftInput.matchId,
      sets: draftInput.sets,
    }),
  );
}

export async function changeMatchDraftScoreAction(
  input: ChangeMatchDraftScoreInput,
) {
  const draftInput = readChangeMatchDraftScoreInput(input);

  return mutateMatchDraft(draftInput, (room) =>
    changeMatchDraftScore(room, {
      delta: draftInput.delta,
      matchId: draftInput.matchId,
      player: draftInput.player,
      score: draftInput.score,
      setIndex: draftInput.setIndex,
    }),
  );
}

export async function completeRoomAction(formData: FormData) {
  await mutateRoom(formData, completeRoom);
}
