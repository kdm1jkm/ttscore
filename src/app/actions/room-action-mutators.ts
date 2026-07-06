import { revalidatePath } from "next/cache";
import { broadcastRoom } from "@/server/realtime";
import {
  getRoomByCode,
  type MatchDraftSaveResult,
  type RoomRow,
} from "@/server/rooms";
import { roomActionMessages } from "./room-action-messages";
import { type RoomFormState, readRoomCode } from "./room-form";
import { assertMatchWriteRateLimit } from "./room-rate-limits";

export function refreshRoom(roomCode: string) {
  broadcastRoom(roomCode, "room:refresh", { roomCode });
  revalidateRoom(roomCode);
}

export async function mutateRoom(
  formData: FormData,
  mutation: (room: RoomRow, roomCode: string) => Promise<void> | void,
) {
  const roomCode = readRoomCode(formData);

  await mutation(requireRoom(roomCode), roomCode);
  refreshRoom(roomCode);
}

export async function mutateRoomForm(
  roomCode: string,
  mutation: (room: RoomRow) => Promise<void> | void,
  { fallbackMessage }: { fallbackMessage: string },
): Promise<RoomFormState> {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return { message: roomActionMessages.roomNotFound };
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

export async function mutateMatchDraft(
  input: { matchId: string; roomCode: string },
  mutation: (room: RoomRow) => Promise<MatchDraftSaveResult>,
) {
  await assertMatchWriteRateLimit(input.roomCode, input.matchId);

  const saved = await mutation(requireRoom(input.roomCode));

  publishMatchDraftSave(input.roomCode, saved);
  return saved;
}

function requireRoom(roomCode: string) {
  const room = getRoomByCode(roomCode);

  if (!room) {
    throw new Error(roomActionMessages.roomNotFound);
  }

  return room;
}

function publishMatchDraftSave(roomCode: string, saved: MatchDraftSaveResult) {
  if (saved.kind === "draft") {
    publishInProgressDraft(roomCode, saved);
    return;
  }

  publishFinishedDraft(roomCode, saved);
}

function publishInProgressDraft(
  roomCode: string,
  saved: Extract<MatchDraftSaveResult, { kind: "draft" }>,
) {
  broadcastRoom(roomCode, "room:match-draft", saved.draft);
  finishMatchDraftMutation(roomCode, saved.refreshRoom);
}

function publishFinishedDraft(
  roomCode: string,
  saved: Exclude<MatchDraftSaveResult, { kind: "draft" }>,
) {
  if (saved.kind === "final") {
    broadcastRoom(roomCode, "room:match-draft", saved.draft);
  }
  broadcastRoom(roomCode, "room:match-draft-clear", {
    roomCode,
    matchId: saved.matchId,
  });
  finishMatchDraftMutation(
    roomCode,
    saved.kind === "final" || saved.refreshRoom,
  );
}

function finishMatchDraftMutation(
  roomCode: string,
  shouldRefreshRoom: boolean,
) {
  if (shouldRefreshRoom) {
    refreshRoom(roomCode);
    return;
  }

  revalidateRoom(roomCode);
}

function revalidateRoom(roomCode: string) {
  revalidatePath(`/r/${roomCode}`);
}
