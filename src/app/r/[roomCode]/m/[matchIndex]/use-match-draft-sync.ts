"use client";

import { useEffect } from "react";
import { io } from "socket.io-client";
import type { MatchDraft } from "./match-input-draft";

export function useMatchDraftSync({
  roomCode,
  matchId,
  onRemoteDraft,
}: {
  roomCode: string;
  matchId: string;
  onRemoteDraft: (draft: MatchDraft) => void;
}) {
  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode || draft.matchId !== matchId) {
        return;
      }

      onRemoteDraft(draft);
    });

    return () => {
      socket.disconnect();
    };
  }, [matchId, onRemoteDraft, roomCode]);
}
