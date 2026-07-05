"use client";

import { useEffect } from "react";
import { io } from "socket.io-client";
import type { MatchDraft } from "../../room-match-utils";

export function useMatchDraftSync({
  roomCode,
  matchId,
  onRemoteClear,
  onRemoteDraft,
}: {
  roomCode: string;
  matchId: string;
  onRemoteClear: () => void;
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
    socket.on(
      "room:match-draft-clear",
      (payload: { roomCode?: string; matchId?: string }) => {
        if (payload.roomCode !== roomCode || payload.matchId !== matchId) {
          return;
        }

        onRemoteClear();
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [matchId, onRemoteClear, onRemoteDraft, roomCode]);
}
