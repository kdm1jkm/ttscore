import type { MatchDraft, MatchDraftClearPayload } from "./room-match-utils";

export type RoomRealtimeHandlers = {
  onDraft: (draft: MatchDraft) => void;
  onDraftClear: (payload: MatchDraftClearPayload) => void;
  onRefresh: () => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
