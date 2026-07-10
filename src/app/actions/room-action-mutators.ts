import { revalidatePath } from "next/cache";
import { broadcastRoom } from "@/server/realtime";
import { createRoomMutationService } from "@/server/room-mutation-service";
import {
  getRoomByCode,
  type MatchDraftSaveResult,
  type RoomRow,
} from "@/server/rooms";
import { roomActionMessages } from "./room-action-messages";
import { type RoomFormState, readRoomCode } from "./room-form";
import { assertMatchWriteRateLimit } from "./room-rate-limits";

const roomMutations = createRoomMutationService({
  assertMatchWriteAllowed: assertMatchWriteRateLimit,
  findRoomByCode: getRoomByCode,
  roomNotFoundMessage: roomActionMessages.roomNotFound,
  broadcastDraft: (roomCode, draft) =>
    broadcastRoom(roomCode, "room:match-draft", draft),
  broadcastDraftClear: (roomCode, matchId) =>
    broadcastRoom(roomCode, "room:match-draft-clear", { roomCode, matchId }),
  broadcastRoomRefresh: (roomCode) =>
    broadcastRoom(roomCode, "room:refresh", { roomCode }),
  revalidateRoom: (roomCode) => revalidatePath(`/r/${roomCode}`),
});

export async function mutateRoom(
  formData: FormData,
  mutation: (room: RoomRow, roomCode: string) => Promise<void> | void,
) {
  return roomMutations.mutateRoom(readRoomCode(formData), mutation);
}

export async function mutateRoomForm(
  roomCode: string,
  mutation: (room: RoomRow) => Promise<void> | void,
  { fallbackMessage }: { fallbackMessage: string },
): Promise<RoomFormState> {
  return roomMutations.mutateRoomForm(roomCode, mutation, fallbackMessage);
}

export async function mutateMatchDraft(
  input: { matchId: string; roomCode: string },
  mutation: (room: RoomRow) => Promise<MatchDraftSaveResult>,
) {
  return roomMutations.mutateMatchDraft(input, mutation);
}
