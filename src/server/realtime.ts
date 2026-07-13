import type { Server } from "socket.io";
import type { MatchDraftSnapshot } from "./room-types.ts";

export type RoomScoreChangedEvent = {
  roomCode: string;
  matchId: string;
  revision: number;
  kind: "draft" | "final" | "clear";
  draft: MatchDraftSnapshot | null;
  refreshRoom: boolean;
};

export type RoomDocumentChangedEvent = {
  roomCode: string;
  revision: number;
};

type RealtimeGlobal = typeof globalThis & {
  __ttscoreIo?: Server;
};

export function realtimeRoomName(roomCode: string) {
  return `room:${roomCode}`;
}

export function setRealtimeServer(io: Server) {
  realtimeGlobal().__ttscoreIo = io;
}

export function clearRealtimeServer() {
  delete realtimeGlobal().__ttscoreIo;
}

export function broadcastRoom(
  roomCode: string,
  event: "room:score-changed" | "room:document-changed",
  payload: RoomScoreChangedEvent | RoomDocumentChangedEvent,
) {
  realtimeGlobal()
    .__ttscoreIo?.to(realtimeRoomName(roomCode))
    .emit(event, payload);
}

function realtimeGlobal() {
  return globalThis as RealtimeGlobal;
}
