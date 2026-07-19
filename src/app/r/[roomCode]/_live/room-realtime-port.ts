import type { RoomRealtimeLiveEvent } from "@/domain/room-events";

export type RoomRealtimeHandlers = {
  onEvent: (event: RoomRealtimeLiveEvent) => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
