import type { RoomRealtimeLiveEvent } from "../../../../domain/room/events.ts";
import type { RoomRealtimeConnectionState } from "./room-sync-policy";

export type RoomRealtimeDiagnostic = {
  code:
    | "auth-anonymous"
    | "auth-session"
    | "payload"
    | "realtime-auth"
    | "subscribe";
  status?: string;
};

export type RoomRealtimeHandlers = {
  onConnectionState?: (state: RoomRealtimeConnectionState) => void;
  onDiagnostic?: (diagnostic: RoomRealtimeDiagnostic) => void;
  onEvent: (event: RoomRealtimeLiveEvent) => void;
  onSnapshotConvergenceRequested?: () => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
