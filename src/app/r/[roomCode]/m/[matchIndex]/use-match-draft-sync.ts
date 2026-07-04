"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import {
  type MatchDraft,
  type SetDraft,
  type SetScore,
  setDraftsToScores,
} from "./match-input-draft";

export function useMatchDraftSync({
  roomCode,
  matchId,
  activeSetIndex,
  sets,
  isFinal,
  canSubmit,
  onRemoteDraft,
}: {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetDraft[];
  isFinal: boolean;
  canSubmit: boolean;
  onRemoteDraft: (sets: SetScore[], activeSetIndex: number) => void;
}) {
  const skipNextDraftSaveRef = useRef(false);

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode || draft.matchId !== matchId) {
        return;
      }

      skipNextDraftSaveRef.current = true;
      onRemoteDraft(draft.sets, draft.activeSetIndex);
    });

    return () => {
      socket.disconnect();
    };
  }, [matchId, onRemoteDraft, roomCode]);

  useEffect(() => {
    if (isFinal || !canSubmit) {
      return;
    }

    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }

    const payload = {
      roomCode,
      matchId,
      activeSetIndex,
      sets: setDraftsToScores(sets),
    };
    const timeout = window.setTimeout(() => {
      saveMatchDraftAction(payload).catch(() => {});
    }, 120);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [activeSetIndex, canSubmit, isFinal, matchId, roomCode, sets]);
}
