"use server";

import { redirect } from "next/navigation";
import { displayNameInput } from "../../../domain/room/rules.ts";
import {
  addMember,
  changeMatchDraftScore,
  completeRoom,
  createRoom,
  deleteMember,
  ensureMatchSetInitialServer,
  generateSchedule,
  moveMember,
  saveMatchDraft,
  selectMatchSetWinner,
  swapMatchSetServer,
  updateMemberSkillLevel,
  updateRoomDetailedScoreSetting,
  updateRoomHandicapSettings,
  updateRoomMatchFormat,
} from "../../../server/room/composition.ts";
import { readCreateRoomDraft } from "./create-form.ts";
import {
  isRoomCode,
  type RoomFormState,
  readAffiliation,
  readDetailedScoreEnabled,
  readDisplayName,
  readMemberId,
  readMemberMoveDirection,
  readRoomCode,
  readRoomName,
  readRoomSettings,
  readScheduleVariant,
  readShuffleEnabled,
  readSkillLevel,
} from "./form.ts";
import {
  type ChangeMatchDraftScoreInput,
  type MatchSetServerInput,
  readChangeMatchDraftScoreInput,
  readMatchSetServerInput,
  readSaveMatchDraftInput,
  readSelectMatchSetWinnerInput,
  type SaveMatchDraftInput,
  type SelectMatchSetWinnerInput,
} from "./match-input.ts";
import { roomActionMessages } from "./messages.ts";
import { mutateMatchDraft, mutateRoom, mutateRoomForm } from "./mutators.ts";
import { oneOnOneRoomCreationInput } from "./one-on-one-room.ts";
import {
  checkAddMemberRateLimit,
  checkRoomCreateRateLimit,
} from "./rate-limits.ts";

export type { RoomFormState } from "./form.ts";

const createRoomFailureMessage =
  "경기방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.";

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

export async function createRoomWithSetupAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const rateLimitMessage = await checkRoomCreateRateLimit();

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  const parsed = readCreateRoomDraft(formData);
  if (!parsed.ok) {
    return { message: parsed.message };
  }

  let code: string;
  try {
    code = await createRoom(parsed.input);
  } catch {
    return { message: createRoomFailureMessage };
  }

  redirect(`/r/${code}`);
}

export async function createOneOnOneRoomAction(
  _state: RoomFormState,
  _formData: FormData,
): Promise<RoomFormState> {
  const rateLimitMessage = await checkRoomCreateRateLimit();

  if (rateLimitMessage) {
    return { message: rateLimitMessage };
  }

  let code: string;
  try {
    code = await createRoom(oneOnOneRoomCreationInput());
  } catch {
    return { message: createRoomFailureMessage };
  }

  redirect(`/r/${code}`);
}

export async function addMemberAction(
  _state: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const roomCode = readRoomCode(formData);
  const displayName = readDisplayName(formData);
  const affiliation = readAffiliation(formData);

  if (!isRoomCode(roomCode)) {
    return { message: roomActionMessages.roomNotFound };
  }

  const input = displayNameInput(displayName);

  if (!input.ok) {
    return {
      message: input.message,
    };
  }

  return mutateRoomForm(
    roomCode,
    async (target) => {
      const rateLimitMessage = await checkAddMemberRateLimit(
        target.realtimeKey,
      );
      if (rateLimitMessage) {
        throw new Error(rateLimitMessage);
      }
      return addMember(
        roomCode,
        input.displayName,
        readSkillLevel(formData),
        affiliation,
      );
    },
    {
      fallbackMessage: "참가자를 추가할 수 없습니다.",
    },
  );
}

export async function updateMatchFormatAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  const { matchFormat, scoringRule } = readRoomSettings(formData);

  await mutateRoom(roomCode, () =>
    updateRoomMatchFormat(roomCode, { matchFormat, scoringRule }),
  );
}

export async function updateHandicapSettingsAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  const { handicap } = readRoomSettings(formData);

  await mutateRoom(roomCode, () =>
    updateRoomHandicapSettings(roomCode, handicap),
  );
}

export async function updateDetailedScoreSettingAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  const detailedScoreEnabled = readDetailedScoreEnabled(formData);

  await mutateRoom(roomCode, () =>
    updateRoomDetailedScoreSetting(roomCode, detailedScoreEnabled),
  );
}

export async function deleteMemberAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  await mutateRoom(roomCode, () =>
    deleteMember(roomCode, readMemberId(formData)),
  );
}

export async function moveMemberAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  await mutateRoom(roomCode, () =>
    moveMember(
      roomCode,
      readMemberId(formData),
      readMemberMoveDirection(formData),
    ),
  );
}

export async function updateMemberSkillLevelAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  await mutateRoom(roomCode, () =>
    updateMemberSkillLevel(
      roomCode,
      readMemberId(formData),
      readSkillLevel(formData),
    ),
  );
}

export async function generateScheduleAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  await mutateRoom(roomCode, () =>
    generateSchedule(roomCode, {
      scheduleVariant: readScheduleVariant(formData),
      shuffleEnabled: readShuffleEnabled(formData),
    }),
  );
}

export async function saveMatchDraftAction(input: SaveMatchDraftInput) {
  const draftInput = readSaveMatchDraftInput(input);

  return mutateMatchDraft(draftInput, () =>
    saveMatchDraft(draftInput.roomCode, draftInput),
  );
}

export async function changeMatchDraftScoreAction(
  input: ChangeMatchDraftScoreInput,
) {
  const draftInput = readChangeMatchDraftScoreInput(input);

  return mutateMatchDraft(draftInput, () =>
    changeMatchDraftScore(draftInput.roomCode, draftInput),
  );
}

export async function selectMatchSetWinnerAction(
  input: SelectMatchSetWinnerInput,
) {
  const winnerInput = readSelectMatchSetWinnerInput(input);
  return mutateMatchDraft(winnerInput, () =>
    selectMatchSetWinner(winnerInput.roomCode, winnerInput),
  );
}

export async function ensureMatchSetInitialServerAction(
  input: MatchSetServerInput,
) {
  const serverInput = readMatchSetServerInput(input);
  return mutateMatchDraft(serverInput, () =>
    ensureMatchSetInitialServer(serverInput.roomCode, serverInput),
  );
}

export async function swapMatchSetServerAction(input: MatchSetServerInput) {
  const serverInput = readMatchSetServerInput(input);
  return mutateMatchDraft(serverInput, () =>
    swapMatchSetServer(serverInput.roomCode, serverInput),
  );
}

export async function completeRoomAction(formData: FormData) {
  const roomCode = readRoomCode(formData);
  await mutateRoom(roomCode, () => completeRoom(roomCode));
}
