import { io } from "socket.io-client";
import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  saveScore: changeMatchDraftScoreAction,
  subscribe(roomCode, { onReconnect, onScore }) {
    const socket = io({ path: "/socket.io", transports: ["websocket"] });
    socket.on("connect", () => socket.emit("room:join", roomCode));
    socket.on("room:joined", onReconnect);
    socket.on("room:score-changed", onScore);

    return () => socket.disconnect();
  },
};
