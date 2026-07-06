import type { Server } from "socket.io";

type RealtimeGlobal = typeof globalThis & {
  __ttscoreIo?: Server;
};

function roomName(roomCode: string) {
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

  io.to(roomName(roomCode)).emit(event, payload);
}

export function realtimeRoomName(roomCode: string) {
  return roomName(roomCode);
}

function realtimeGlobal() {
  return globalThis as RealtimeGlobal;
}
