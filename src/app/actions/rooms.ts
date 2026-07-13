"use server";

import { redirect } from "next/navigation";
import { displayNameInput } from "@/lib/room-rules";
import {
  addMember,
  changeMatchDraftScore,
  completeRoom,
  createRoom,
  deleteMember,
  generateSchedule,
  moveMember,
  saveMatchDraft,
  selectMatchSetWinner,
  shuffleMembers,
  updateMemberSkillLevel,
  updateRoomDetailedScoreSetting,
  updateRoomHandicapSettings,
  updateRoomMatchFormat,
} from "@/server/rooms";
import { roomActionMessages } from "./room-action-messages";
import {
  mutateMatchDraft,
  mutateRoom,
  mutateRoomForm,
} from "./room-action-mutators";
import {
  isRoomCode,
  type RoomFormState,
  readDetailedScoreEnabled,
  readDisplayName,
  readMemberId,
  readMemberMoveDirection,
  readRoomCode,
  readRoomName,
  readRoomSettings,
  readScheduleVariant,
  readSkillLevel,
} from "./room-form";
import {
  type ChangeMatchDraftScoreInput,
  readChangeMatchDraftScoreInput,
  readSaveMatchDraftInput,
  readSelectMatchSetWinnerInput,
  type SaveMatchDraftInput,
  type SelectMatchSetWinnerInput,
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
  const code = await createRoom({ name });

  redirect(`/r/${code}`);
}

export async function addMemberAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const roomCode = readRoomCode(formData);
  const displayName = readDisplayName(formData);

  if (!isRoomCode(roomCode)) {
    return { message: roomActionMessages.roomNotFound };
  }

  const rateLimitMessage = await checkAddMemberRateLimit(roomCode);

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  const input = displayNameInput(displayName);

  if (!input.ok) {
    return {
      message: input.message,
    };
  }

  return mutateRoomForm(
    roomCode,
    (room) => addMember(room, input.displayName, readSkillLevel(formData)),
    {
      fallbackMessage: "참가자를 추가할 수 없습니다.",
    },
  );
}

export async function updateMatchFormatAction(formData: FormData) {
  const { matchFormat, scoringRule } = readRoomSettings(formData);

  await mutateRoom(formData, (room) =>
    updateRoomMatchFormat(room, { matchFormat, scoringRule }),
  );
}

export async function updateHandicapSettingsAction(formData: FormData) {
  const { handicap } = readRoomSettings(formData);

  await mutateRoom(formData, (room) =>
    updateRoomHandicapSettings(room, handicap),
  );
}

export async function updateDetailedScoreSettingAction(formData: FormData) {
  const detailedScoreEnabled = readDetailedScoreEnabled(formData);

  await mutateRoom(formData, (room) =>
    updateRoomDetailedScoreSetting(room, detailedScoreEnabled),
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

export async function updateMemberSkillLevelAction(formData: FormData) {
  await mutateRoom(formData, (room) =>
    updateMemberSkillLevel(
      room,
      readMemberId(formData),
      readSkillLevel(formData),
    ),
  );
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

export async function selectMatchSetWinnerAction(
  input: SelectMatchSetWinnerInput,
) {
  const winnerInput = readSelectMatchSetWinnerInput(input);
  return mutateMatchDraft(winnerInput, (room) =>
    selectMatchSetWinner(room, winnerInput),
  );
}

export async function completeRoomAction(formData: FormData) {
  await mutateRoom(formData, completeRoom);
}
