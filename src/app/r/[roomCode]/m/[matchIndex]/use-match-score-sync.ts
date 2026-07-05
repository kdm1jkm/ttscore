"use client";

import { useCallback } from "react";
import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import type { MatchDraft } from "../../room-match-utils";
import type { DisplaySide } from "./match-input-draft";
import { playerForDisplaySide } from "./match-input-draft";
import { useMatchDraftSync } from "./use-match-draft-sync";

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
    (saved: Awaited<ReturnType<typeof changeMatchDraftScoreAction>>) => {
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

  useMatchDraftSync({
    matchId,
    onRemoteClear: clearRemoteDraft,
    onRemoteDraft: replaceWithRemote,
    roomCode,
  });

  return { setDisplaySide, stepDisplaySide };
}
