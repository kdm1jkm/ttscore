import type { RoomRealtimeLiveEvent } from "@/domain/room-events";
import type { RoomRealtimeConnectionState } from "./room-sync-policy";

export type RoomRealtimeDiagnostic = {
  code: "auth-anonymous" | "auth-session" | "realtime-auth" | "subscribe";
  status?: string;
};

export function roomRealtimeDiagnosticMessage(
  diagnostic: RoomRealtimeDiagnostic,
) {
  if (diagnostic.code === "auth-anonymous") {
    return "Realtime 익명 세션을 만들지 못했습니다. 새로고침하면 연결을 다시 시도합니다.";
  }
  if (diagnostic.code === "auth-session") {
    return "Realtime 세션을 확인하지 못했습니다. 새로고침하면 연결을 다시 시도합니다.";
  }
  if (diagnostic.code === "realtime-auth") {
    return "Realtime 인증을 완료하지 못했습니다. 새로고침하면 연결을 다시 시도합니다.";
  }
  return diagnostic.status
    ? `Realtime 구독이 중단되었습니다(${diagnostic.status}). 저장된 결과는 새로고침하면 확인할 수 있습니다.`
    : "Realtime 구독이 중단되었습니다. 저장된 결과는 새로고침하면 확인할 수 있습니다.";
}

export type RoomRealtimeHandlers = {
  onConnectionState?: (state: RoomRealtimeConnectionState) => void;
  onDiagnostic?: (diagnostic: RoomRealtimeDiagnostic) => void;
  onEvent: (event: RoomRealtimeLiveEvent) => void;
};

export type RoomRealtimePort = {
  subscribe: (roomCode: string, handlers: RoomRealtimeHandlers) => () => void;
};
