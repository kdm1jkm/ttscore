import type { RoomRealtimeEvent } from "@/domain/room-events";
import type { MatchDraftSaveResult, MatchSetServerInput } from "@/server/rooms";
import type { displaySideScoreChangeInput } from "./match-display-side";

type MatchScoreChange = ReturnType<typeof displaySideScoreChangeInput>;

export type MatchScorePort = {
  ensureServer: (
    input: MatchSetServerInput & { roomCode: string },
  ) => Promise<MatchDraftSaveResult>;
  saveScore: (input: MatchScoreChange) => Promise<MatchDraftSaveResult>;
  swapServer: (
    input: MatchSetServerInput & { roomCode: string },
  ) => Promise<MatchDraftSaveResult>;
  subscribe: (
    roomCode: string,
    handlers: {
      onEvent: (event: RoomRealtimeEvent) => void;
      onReconnect: () => void;
    },
  ) => () => void;
};
