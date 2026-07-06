"use client";

import { useCallback, useEffect } from "react";
import { io } from "socket.io-client";
import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import type { MatchDraftSaveResult } from "@/server/rooms";
import {
  isMatchDraftClearFor,
  isMatchDraftFor,
  type MatchDraft,
  type MatchDraftClearPayload,
} from "../../room-match-utils";
import {
  type DisplaySide,
  displaySideScoreChangeInput,
} from "./match-display-side";
import { savedMatchDraft } from "./match-save-result";

type SaveDisplaySideScoreInput = {
  activeSetIndex: number;
  delta?: number;
  matchId: string;
  roomCode: string;
  score?: number;
  side: DisplaySide;
  swapped: boolean;
};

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
      const draft = savedMatchDraft(saved);

      if (draft) {
        replaceWithRemote(draft);
        return;
      }

      clearRemoteDraft();
    },
    [clearRemoteDraft, replaceWithRemote],
  );

  const stepDisplaySide = useCallback(
    (side: DisplaySide, delta: number) => {
      void saveDisplaySideScore({
        activeSetIndex,
        delta,
        matchId,
        roomCode,
        side,
        swapped,
      }).then(applySavedMatchState);
    },
    [activeSetIndex, applySavedMatchState, matchId, roomCode, swapped],
  );

  const setDisplaySide = useCallback(
    (side: DisplaySide, score: number) => {
      void saveDisplaySideScore({
        activeSetIndex,
        matchId,
        roomCode,
        score,
        side,
        swapped,
      }).then(applySavedMatchState);
    },
    [activeSetIndex, applySavedMatchState, matchId, roomCode, swapped],
  );

  useMatchDraftSocket({
    clearRemoteDraft,
    matchId,
    replaceWithRemote,
    roomCode,
  });

  return { setDisplaySide, stepDisplaySide };
}

function useMatchDraftSocket({
  clearRemoteDraft,
  matchId,
  replaceWithRemote,
  roomCode,
}: {
  clearRemoteDraft: () => void;
  matchId: string;
  replaceWithRemote: (draft: MatchDraft) => void;
  roomCode: string;
}) {
  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (!isMatchDraftFor(draft, { matchId, roomCode })) {
        return;
      }

      replaceWithRemote(draft);
    });
    socket.on("room:match-draft-clear", (payload: MatchDraftClearPayload) => {
      if (!isMatchDraftClearFor(payload, { matchId, roomCode })) {
        return;
      }

      clearRemoteDraft();
    });

    return () => {
      socket.disconnect();
    };
  }, [clearRemoteDraft, matchId, replaceWithRemote, roomCode]);
}

function saveDisplaySideScore({
  activeSetIndex,
  delta,
  matchId,
  roomCode,
  score,
  side,
  swapped,
}: SaveDisplaySideScoreInput) {
  return changeMatchDraftScoreAction(
    displaySideScoreChangeInput({
      activeSetIndex,
      delta,
      matchId,
      roomCode,
      score,
      side,
      swapped,
    }),
  );
}
