"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import { currentProgressSetIndex } from "@/lib/match-progress";
import type { RoomSnapshot } from "@/server/rooms";
import {
  type MatchDraft,
  type SetDraft,
  type SetScore,
  setDraftsToScores,
} from "./match-input-draft";

export function useMatchDraftSync({
  roomCode,
  matchId,
  sets,
  scoringRule,
  canSave,
  onRemoteDraft,
}: {
  roomCode: string;
  matchId: string;
  sets: SetDraft[];
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  canSave: boolean;
  onRemoteDraft: (sets: SetScore[]) => void;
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
      onRemoteDraft(draft.sets);
    });

    return () => {
      socket.disconnect();
    };
  }, [matchId, onRemoteDraft, roomCode]);

  useEffect(() => {
    if (!canSave) {
      return;
    }

    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }

    const scoreSets = setDraftsToScores(sets);
    const payload = {
      roomCode,
      matchId,
      activeSetIndex: currentProgressSetIndex(scoreSets, scoringRule),
      sets: scoreSets,
    };
    const timeout = window.setTimeout(() => {
      saveMatchDraftAction(payload).catch(() => {});
    }, 120);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [canSave, matchId, roomCode, scoringRule, sets]);
}
