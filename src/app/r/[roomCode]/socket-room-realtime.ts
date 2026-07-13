import { io } from "socket.io-client";
import type { RoomRealtimePort } from "./room-realtime-port";

export const socketRoomRealtime: RoomRealtimePort = {
  subscribe(roomCode, { onDocumentChanged, onReconnect, onScore }) {
    const socket = io({ path: "/socket.io", transports: ["websocket"] });
    socket.on("connect", () => socket.emit("room:join", roomCode));
    socket.on("room:joined", onReconnect);
    socket.on("room:document-changed", onDocumentChanged);
    socket.on("room:score-changed", onScore);

    return () => socket.disconnect();
  },
};
