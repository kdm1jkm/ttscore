import { revalidatePath } from "next/cache";
import { broadcastRoom } from "@/server/data/realtime";
import { createRoomMutationPublisher } from "@/server/room-mutation-publisher";
import type { MatchDraftSaveResult, RoomMutationResult } from "@/server/rooms";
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
  return publisher.document(roomCode, mutation);
}

export async function mutateRoomForm(
  roomCode: string,
  mutation: () => Promise<RoomMutationResult>,
  { fallbackMessage }: { fallbackMessage: string },
): Promise<RoomFormState> {
  try {
    await publisher.document(roomCode, mutation);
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
  await assertMatchWriteRateLimit(input.roomCode, input.matchId);
  return publisher.score(input, mutation);
}
