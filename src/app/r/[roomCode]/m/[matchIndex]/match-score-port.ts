import type { RoomScoreChangedEvent } from "@/domain/room-events";
import type { MatchDraftSaveResult } from "@/server/rooms";
import type { displaySideScoreChangeInput } from "./match-display-side";

type MatchScoreChange = ReturnType<typeof displaySideScoreChangeInput>;

export type MatchScorePort = {
  saveScore: (input: MatchScoreChange) => Promise<MatchDraftSaveResult>;
  subscribe: (
    roomCode: string,
    handlers: {
      onReconnect: () => void;
      onScore: (event: RoomScoreChangedEvent) => void;
    },
  ) => () => void;
};
