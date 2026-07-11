import { io } from "socket.io-client";
import type { RoomRealtimePort } from "./room-realtime-port";

export const socketRoomRealtime: RoomRealtimePort = {
  subscribe(roomCode, { onDraft, onDraftClear, onRefresh }) {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:refresh", onRefresh);
    socket.on("room:match-draft", onDraft);
    socket.on("room:match-draft-clear", onDraftClear);

    return () => socket.disconnect();
  },
};
