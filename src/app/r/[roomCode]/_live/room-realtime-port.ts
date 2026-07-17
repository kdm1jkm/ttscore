import type { RoomRealtimeEvent } from "@/domain/room-events";

export type RoomRealtimeHandlers = {
  onEvent: (event: RoomRealtimeEvent) => void;
  onReconnect: () => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
