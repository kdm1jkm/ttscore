"use client";

import { useCallback, useEffect } from "react";
import { io } from "socket.io-client";
import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import type { MatchDraftSaveResult } from "@/server/rooms";
import type { MatchDraft } from "../../room-match-utils";
import { playerForDisplaySide } from "./match-display-side";

type DisplaySide = Parameters<typeof playerForDisplaySide>[1];

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  matchId,
  replaceWithRemote,
  roomCode,
  swapped,
}: {
  activeSetIndex: number;
  clearRemoteDraft: () => void;
  matchId: string;
  replaceWithRemote: (draft: MatchDraft) => void;
  roomCode: string;
  swapped: boolean;
}) {
  const applySavedMatchState = useCallback(
    (saved: MatchDraftSaveResult) => {
      if ("draft" in saved && saved.draft) {
        replaceWithRemote(saved.draft);
        return;
      }

      clearRemoteDraft();
    },
    [clearRemoteDraft, replaceWithRemote],
  );

  const stepDisplaySide = useCallback(
    (side: DisplaySide, delta: number) => {
      void changeMatchDraftScoreAction({
        delta,
        matchId,
        player: playerForDisplaySide(swapped, side),
        roomCode,
        setIndex: activeSetIndex,
      }).then(applySavedMatchState);
    },
    [activeSetIndex, applySavedMatchState, matchId, roomCode, swapped],
  );

  const setDisplaySide = useCallback(
    (side: DisplaySide, score: number) => {
      void changeMatchDraftScoreAction({
        matchId,
        player: playerForDisplaySide(swapped, side),
        roomCode,
        score,
        setIndex: activeSetIndex,
      }).then(applySavedMatchState);
    },
    [activeSetIndex, applySavedMatchState, matchId, roomCode, swapped],
  );

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode || draft.matchId !== matchId) {
        return;
      }

      replaceWithRemote(draft);
    });
    socket.on(
      "room:match-draft-clear",
      (payload: { roomCode?: string; matchId?: string }) => {
        if (payload.roomCode !== roomCode || payload.matchId !== matchId) {
          return;
        }

        clearRemoteDraft();
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [clearRemoteDraft, matchId, replaceWithRemote, roomCode]);

  return { setDisplaySide, stepDisplaySide };
}
