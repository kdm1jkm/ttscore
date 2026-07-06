import type { Server } from "socket.io";

type RealtimeGlobal = typeof globalThis & {
  __ttscoreIo?: Server;
};

export function realtimeRoomName(roomCode: string) {
  return `room:${roomCode}`;
}

export function setRealtimeServer(io: Server) {
  realtimeGlobal().__ttscoreIo = io;
}

export function broadcastRoom(
  roomCode: string,
  event: string,
  payload: unknown,
) {
  const io = realtimeGlobal().__ttscoreIo;

  if (!io) {
    return;
  }

  io.to(realtimeRoomName(roomCode)).emit(event, payload);
}

function realtimeGlobal() {
  return globalThis as RealtimeGlobal;
}
