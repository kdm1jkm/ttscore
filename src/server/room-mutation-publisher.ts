import type {
  RoomDocumentChangedEvent,
  RoomScoreChangedEvent,
} from "../domain/room-events.ts";
import type {
  MatchDraftSaveResult,
  RoomMutationResult,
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
      roomCode: string,
      mutation: () => Promise<RoomMutationResult>,
    ) {
      const result = await mutation();
      if (result.changed) {
        await effects.publishDocument({ roomCode, revision: result.revision });
        effects.revalidate(roomCode);
      }
      return result;
    },

    async score(
      input: { matchId: string; roomCode: string },
      mutation: () => Promise<MatchDraftSaveResult>,
    ) {
      const saved = await mutation();
      await effects.publishScore({
        roomCode: input.roomCode,
        matchId: saved.matchId,
        revision: saved.revision,
        kind: saved.kind,
        draft: "draft" in saved ? saved.draft : null,
        refreshRoom: saved.refreshRoom,
      });
      effects.revalidate(input.roomCode);
      return saved;
    },
  };
}
