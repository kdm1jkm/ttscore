import type {
  RoomDocumentChangedEvent,
  RoomScoreChangedEvent,
} from "../domain/room-events.ts";
import type {
  MatchDraftSaveResult,
  RoomMutationResult,
  RoomWriteTarget,
} from "./room-application-service.ts";

export type RoomMutationPublisherEffects = {
  publishDocument(event: RoomDocumentChangedEvent): Promise<void> | void;
  publishScore(event: RoomScoreChangedEvent): Promise<void> | void;
  revalidate(roomCode: string): void;
};

export function createRoomMutationPublisher(
  effects: RoomMutationPublisherEffects,
) {
  return {
    async document(
      target: RoomWriteTarget,
      mutation: () => Promise<RoomMutationResult>,
    ) {
      const result = await mutation();
      if (result.changed) {
        await effects.publishDocument({
          roomCode: target.realtimeKey,
          revision: result.revision,
        });
        for (const roomCode of target.roomCodes) {
          effects.revalidate(roomCode);
        }
      }
      return result;
    },

    async score(
      target: RoomWriteTarget,
      mutation: () => Promise<MatchDraftSaveResult>,
    ) {
      const saved = await mutation();
      await effects.publishScore({
        roomCode: target.realtimeKey,
        matchId: saved.matchId,
        revision: saved.revision,
        kind: saved.kind,
        draft: "draft" in saved ? saved.draft : null,
        refreshRoom: saved.refreshRoom,
      });
      for (const roomCode of target.roomCodes) {
        effects.revalidate(roomCode);
      }
      return saved;
    },
  };
}
