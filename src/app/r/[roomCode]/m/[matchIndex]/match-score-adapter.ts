import { io } from "socket.io-client";
import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  saveScore: changeMatchDraftScoreAction,
  subscribe(roomCode, { onDraft, onDraftClear }) {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", onDraft);
    socket.on("room:match-draft-clear", onDraftClear);

    return () => socket.disconnect();
  },
};
