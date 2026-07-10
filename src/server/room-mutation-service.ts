import type { MatchDraftSaveResult } from "./room-match-drafts.ts";
import type { MatchDraftSnapshot, RoomRow } from "./room-types.ts";

export type RoomMutationEffects = {
  broadcastDraft(roomCode: string, draft: MatchDraftSnapshot): void;
  broadcastDraftClear(roomCode: string, matchId: string): void;
  broadcastRoomRefresh(roomCode: string): void;
  revalidateRoom(roomCode: string): void;
};

export type RoomMutationDependencies = RoomMutationEffects & {
  assertMatchWriteAllowed(roomCode: string, matchId: string): Promise<void>;
  findRoomByCode(roomCode: string): RoomRow | undefined;
  roomNotFoundMessage: string;
};

export function createRoomMutationService(
  dependencies: RoomMutationDependencies,
) {
  function requireRoom(roomCode: string) {
    const room = dependencies.findRoomByCode(roomCode);

    if (!room) {
      throw new Error(dependencies.roomNotFoundMessage);
    }

    return room;
  }

  function refreshRoom(roomCode: string) {
    dependencies.broadcastRoomRefresh(roomCode);
    dependencies.revalidateRoom(roomCode);
  }

  return {
    async mutateRoom(
      roomCode: string,
      mutation: (room: RoomRow, roomCode: string) => Promise<void> | void,
    ) {
      await mutation(requireRoom(roomCode), roomCode);
      refreshRoom(roomCode);
    },

    async mutateRoomForm(
      roomCode: string,
      mutation: (room: RoomRow) => Promise<void> | void,
      fallbackMessage: string,
    ) {
      const room = dependencies.findRoomByCode(roomCode);
      if (!room) {
        return { message: dependencies.roomNotFoundMessage };
      }

      try {
        await mutation(room);
      } catch (error) {
        return {
          message: error instanceof Error ? error.message : fallbackMessage,
        };
      }

      refreshRoom(roomCode);
      return { message: "" };
    },

    async mutateMatchDraft(
      input: { matchId: string; roomCode: string },
      mutation: (room: RoomRow) => Promise<MatchDraftSaveResult>,
    ) {
      await dependencies.assertMatchWriteAllowed(input.roomCode, input.matchId);
      const saved = await mutation(requireRoom(input.roomCode));

      publishMatchDraftSave(dependencies, input.roomCode, saved);
      return saved;
    },
  };
}

export function publishMatchDraftSave(
  effects: RoomMutationEffects,
  roomCode: string,
  saved: MatchDraftSaveResult,
) {
  if (saved.kind === "draft") {
    effects.broadcastDraft(roomCode, saved.draft);
  } else {
    if (saved.kind === "final") {
      effects.broadcastDraft(roomCode, saved.draft);
    }
    effects.broadcastDraftClear(roomCode, saved.matchId);
  }

  const shouldRefresh = saved.kind === "final" || saved.refreshRoom;
  if (shouldRefresh) {
    effects.broadcastRoomRefresh(roomCode);
  }
  effects.revalidateRoom(roomCode);
}
