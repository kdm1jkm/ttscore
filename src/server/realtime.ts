import type { Server } from "socket.io";

type RealtimeGlobal = typeof globalThis & {
  __ttscoreIo?: Server;
};

function roomName(roomCode: string) {
  return `room:${roomCode}`;
}

function publicRoomName(roomCode: string) {
  return `room-public:${roomCode}`;
}

export function setRealtimeServer(io: Server) {
  (globalThis as RealtimeGlobal).__ttscoreIo = io;
}

export function broadcastRoom(
  roomCode: string,
  event: string,
  payload: unknown,
) {
  const io = (globalThis as RealtimeGlobal).__ttscoreIo;

  if (!io) {
    return;
  }

  io.to(roomName(roomCode)).emit(event, payload);
}

export function broadcastPublicRoom(
  roomCode: string,
  event: string,
  payload: unknown,
) {
  const io = (globalThis as RealtimeGlobal).__ttscoreIo;

  if (!io) {
    return;
  }

  io.to(publicRoomName(roomCode)).emit(event, payload);
}

export function realtimeRoomName(roomCode: string) {
  return roomName(roomCode);
}

export function realtimePublicRoomName(roomCode: string) {
  return publicRoomName(roomCode);
}
