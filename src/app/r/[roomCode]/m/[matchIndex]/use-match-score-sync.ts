import { useCallback, useEffect, useRef, useState } from "react";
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
  refresh,
  realtimeKey,
  replaceWithRemote,
  revision,
  roomCode,
  scorePort,
  swapped,
}: {
  activeSetIndex: number;
  clearRemoteDraft: () => void;
  matchId: string;
  refresh: () => void;
  realtimeKey: string;
  replaceWithRemote: Parameters<
    typeof applySavedMatchState
  >[1]["replaceWithRemote"];
  revision: number;
  roomCode: string;
  scorePort: MatchScorePort;
  swapped: boolean;
}) {
  const [saveError, setSaveError] = useState("");
  const revisionRef = useRef(revision);
  revisionRef.current = Math.max(revisionRef.current, revision);
  const applySavedState = useCallback(
    (saved: Awaited<ReturnType<MatchScorePort["saveScore"]>>) => {
      setSaveError("");
      revisionRef.current = Math.max(revisionRef.current, saved.revision);
      applySavedMatchState(saved, { clearRemoteDraft, replaceWithRemote });
    },
    [clearRemoteDraft, replaceWithRemote],
  );
  const handleSaveError = useCallback(
    (error: unknown) => {
      setSaveError(
        error instanceof Error
          ? error.message
          : "점수를 저장하지 못했습니다. 다시 시도해 주세요.",
      );
      refresh();
    },
    [refresh],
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
        .then(applySavedState)
        .catch(handleSaveError);
    },
    [
      activeSetIndex,
      applySavedState,
      handleSaveError,
      matchId,
      roomCode,
      scorePort,
      swapped,
    ],
  );

  const setDisplaySide = useCallback(
    (side: DisplaySide, score: number | undefined) => {
      void scorePort
        .saveScore(
          displaySideScoreChangeInput({
            activeSetIndex,
            matchId,
            roomCode,
            score: score ?? null,
            side,
            swapped,
          }),
        )
        .then(applySavedState)
        .catch(handleSaveError);
    },
    [
      activeSetIndex,
      applySavedState,
      handleSaveError,
      matchId,
      roomCode,
      scorePort,
      swapped,
    ],
  );

  useEffect(() => {
    return scorePort.subscribe(realtimeKey, {
      onReconnect: refresh,
      onScore: (event) => {
        if (
          event.roomCode !== realtimeKey ||
          event.matchId !== matchId ||
          event.revision <= revisionRef.current
        ) {
          return;
        }
        revisionRef.current = event.revision;
        if (event.kind === "clear" || !event.draft) {
          clearRemoteDraft();
        } else {
          replaceWithRemote(event.draft);
        }
        if (event.refreshRoom) {
          refresh();
        }
      },
    });
  }, [
    clearRemoteDraft,
    matchId,
    refresh,
    replaceWithRemote,
    realtimeKey,
    scorePort,
  ]);

  return { saveError, setDisplaySide, stepDisplaySide };
}
