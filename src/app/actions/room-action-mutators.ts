import { revalidatePath } from "next/cache";
import { broadcastRoom } from "@/server/data/realtime";
import { createRoomMutationPublisher } from "@/server/room-mutation-publisher";
import {
  type MatchDraftSaveResult,
  type RoomMutationResult,
  type RoomWriteTarget,
  requireRoomWriteTarget,
} from "@/server/rooms";
import type { RoomFormState } from "./room-form";
import { assertMatchWriteRateLimit } from "./room-rate-limits";

const publisher = createRoomMutationPublisher({
  revalidate: (roomCode) => revalidatePath(`/r/${roomCode}`),
  publishDocument: (event) =>
    broadcastRoom(event.roomCode, "room:document-changed", event),
  publishScore: (event) =>
    broadcastRoom(event.roomCode, "room:score-changed", event),
});

export async function mutateRoom(
  roomCode: string,
  mutation: () => Promise<RoomMutationResult>,
) {
  const target = await requireRoomWriteTarget(roomCode);
  return publisher.document(target, mutation);
}

export async function mutateRoomForm(
  roomCode: string,
  mutation: (target: RoomWriteTarget) => Promise<RoomMutationResult>,
  { fallbackMessage }: { fallbackMessage: string },
): Promise<RoomFormState> {
  try {
    const target = await requireRoomWriteTarget(roomCode);
    await publisher.document(target, () => mutation(target));
    return { message: "" };
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : fallbackMessage,
    };
  }
}

export async function mutateMatchDraft(
  input: { matchId: string; roomCode: string },
  mutation: () => Promise<MatchDraftSaveResult>,
) {
  const target = await requireRoomWriteTarget(input.roomCode);
  await assertMatchWriteRateLimit(target.realtimeKey, input.matchId);
  return publisher.score(target, mutation);
}
