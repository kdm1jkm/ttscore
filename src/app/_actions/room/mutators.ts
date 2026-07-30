import type { MatchDraftSaveResult } from "../../../domain/room/match-results.ts";
import {
  type RoomMutationResult,
  type RoomWriteTarget,
  requireRoomWriteTarget,
} from "../../../server/room/composition.ts";
import type { RoomFormState } from "./form.ts";
import { assertMatchWriteRateLimit } from "./rate-limits.ts";

export async function mutateRoom(
  roomCode: string,
  mutation: () => Promise<RoomMutationResult>,
) {
  await requireRoomWriteTarget(roomCode);
  return mutation();
}

export async function mutateRoomForm(
  roomCode: string,
  mutation: (target: RoomWriteTarget) => Promise<RoomMutationResult>,
  { fallbackMessage }: { fallbackMessage: string },
): Promise<RoomFormState> {
  try {
    const target = await requireRoomWriteTarget(roomCode);
    await mutation(target);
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
  return mutation();
}
