"use client";

import { useCallback, useEffect } from "react";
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
import type { MatchScorePort } from "./match-score-port";
import { applySavedMatchState } from "./match-score-sync-model";

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  matchId,
  replaceWithRemote,
  roomCode,
  scorePort,
  swapped,
}: {
  activeSetIndex: number;
  clearRemoteDraft: () => void;
  matchId: string;
  replaceWithRemote: (draft: MatchDraft) => void;
  roomCode: string;
  scorePort: MatchScorePort;
  swapped: boolean;
}) {
  const applySavedState = useCallback(
    (saved: Awaited<ReturnType<MatchScorePort["saveScore"]>>) =>
      applySavedMatchState(saved, { clearRemoteDraft, replaceWithRemote }),
    [clearRemoteDraft, replaceWithRemote],
  );

  const stepDisplaySide = useCallback(
    (side: DisplaySide, delta: number) => {
      void scorePort
        .saveScore(
          displaySideScoreChangeInput({
            activeSetIndex,
            delta,
            matchId,
            roomCode,
            side,
            swapped,
          }),
        )
        .then(applySavedState);
    },
    [activeSetIndex, applySavedState, matchId, roomCode, scorePort, swapped],
  );

  const setDisplaySide = useCallback(
    (side: DisplaySide, score: number) => {
      void scorePort
        .saveScore(
          displaySideScoreChangeInput({
            activeSetIndex,
            matchId,
            roomCode,
            score,
            side,
            swapped,
          }),
        )
        .then(applySavedState);
    },
    [activeSetIndex, applySavedState, matchId, roomCode, scorePort, swapped],
  );

  useMatchDraftSocket({
    clearRemoteDraft,
    matchId,
    replaceWithRemote,
    roomCode,
    scorePort,
  });

  return { setDisplaySide, stepDisplaySide };
}

function useMatchDraftSocket({
  clearRemoteDraft,
  matchId,
  replaceWithRemote,
  roomCode,
  scorePort,
}: {
  clearRemoteDraft: () => void;
  matchId: string;
  replaceWithRemote: (draft: MatchDraft) => void;
  roomCode: string;
  scorePort: MatchScorePort;
}) {
  useEffect(() => {
    return scorePort.subscribe(roomCode, {
      onDraft: (draft: MatchDraft) => {
        if (!isMatchDraftFor(draft, { matchId, roomCode })) {
          return;
        }

        replaceWithRemote(draft);
      },
      onDraftClear: (payload: MatchDraftClearPayload) => {
        if (!isMatchDraftClearFor(payload, { matchId, roomCode })) {
          return;
        }

        clearRemoteDraft();
      },
    });
  }, [clearRemoteDraft, matchId, replaceWithRemote, roomCode, scorePort]);
}
