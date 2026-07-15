import type {
  RoomDocumentChangedEvent,
  RoomScoreChangedEvent,
} from "@/domain/room-events";

export type RoomRealtimeHandlers = {
  onDocumentChanged: (event: RoomDocumentChangedEvent) => void;
  onReconnect: () => void;
  onScore: (event: RoomScoreChangedEvent) => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
