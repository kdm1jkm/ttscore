import type { RoomRealtimeLiveEvent } from "@/domain/room-events";

export type RoomRealtimeDiagnostic = {
  code: "auth-anonymous" | "auth-session" | "realtime-auth" | "subscribe";
  status?: string;
};

export type RoomRealtimeHandlers = {
  onDiagnostic?: (diagnostic: RoomRealtimeDiagnostic) => void;
  onEvent: (event: RoomRealtimeLiveEvent) => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
