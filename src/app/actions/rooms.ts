"use server";

import { redirect } from "next/navigation";
import {
  hasValidDisplayNameLength,
  maximumDisplayNameLength,
  minimumDisplayNameLength,
} from "@/lib/room-rules";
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
  mutateMatchDraft,
  mutateRoom,
  refreshRoom,
} from "./room-action-mutators";
import {
  isRoomCode,
  type RoomFormState,
  readDisplayName,
  readMemberId,
  readMemberMoveDirection,
  readRoomCode,
  readRoomName,
  readRoomSettings,
  readScheduleVariant,
} from "./room-form";
import {
  type ChangeMatchDraftScoreInput,
  readChangeMatchDraftScoreInput,
  readSaveMatchDraftInput,
  type SaveMatchDraftInput,
} from "./room-match-input";
import {
  checkAddMemberRateLimit,
  checkRoomCreateRateLimit,
} from "./room-rate-limits";

export type { RoomFormState } from "./room-form";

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

  if (!isRoomCode(roomCode)) {
    return { message: "방을 찾을 수 없습니다." };
  }

  const rateLimitMessage = await checkAddMemberRateLimit(roomCode);

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  if (!hasValidDisplayNameLength(displayName)) {
    return {
      message: `참가자 이름을 ${minimumDisplayNameLength}-${maximumDisplayNameLength}자로 입력해 주세요.`,
    };
  }

  return mutateRoomForm(roomCode, (room) => addMember(room, displayName), {
    fallbackMessage: "참가자를 추가할 수 없습니다.",
  });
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
    deleteMember(room, readMemberId(formData)),
  );
}

export async function moveMemberAction(formData: FormData) {
  await mutateRoom(formData, (room) =>
    moveMember(room, readMemberId(formData), readMemberMoveDirection(formData)),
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
    saveMatchDraft(room, draftInput),
  );
}

export async function changeMatchDraftScoreAction(
  input: ChangeMatchDraftScoreInput,
) {
  const draftInput = readChangeMatchDraftScoreInput(input);

  return mutateMatchDraft(draftInput, (room) =>
    changeMatchDraftScore(room, draftInput),
  );
}

export async function completeRoomAction(formData: FormData) {
  await mutateRoom(formData, completeRoom);
}

async function mutateRoomForm(
  roomCode: string,
  mutation: (room: RoomRow) => Promise<void> | void,
  { fallbackMessage }: { fallbackMessage: string },
): Promise<RoomFormState> {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return { message: "방을 찾을 수 없습니다." };
  }

  try {
    await mutation(room);
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : fallbackMessage,
    };
  }

  await refreshRoom(roomCode);
  return { message: "" };
}
