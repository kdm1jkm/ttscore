import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserUuidV7String } from "@/lib/uuid-v7";
import type { MatchDraftSaveResult } from "../../../../../domain/room/match-results.ts";
import { useRoomLiveStoreApi } from "../../_live/room-live-state";
import type {
  MatchDraft,
  MatchTableMatch,
} from "../../_matches/room-match-utils";
import {
  type DisplaySide,
  displaySideScoreChangeFromSnapshot,
} from "./match-display-side";
import type { MatchScorePort } from "./match-score-port";
import {
  applyCurrentSavedMatchResult,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  matchDraftSaveWarningMessage,
} from "./match-score-sync-model";

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  match,
  replaceWithRemote,
  optimisticEnabled,
  roomCode,
  roomCompleted,
  scorePort,
  swapped,
}: {
  activeSetIndex: number;
  clearRemoteDraft: () => void;
  match: MatchTableMatch;
  replaceWithRemote: (draft: MatchDraft) => void;
  optimisticEnabled: boolean;
  roomCode: string;
  roomCompleted: boolean;
  scorePort: MatchScorePort;
  swapped: boolean;
}) {
  const [liveRoomCompleted, setLiveRoomCompleted] = useState(roomCompleted);
  const [saveError, setSaveError] = useState("");
  const [serverPending, setServerPending] = useState(false);
  const liveStore = useRoomLiveStoreApi();
  const highestAppliedRevision = useRef<number | null>(null);

  const applySurface = useCallback(
    (surface: MatchRealtimeSnapshot) => {
      setLiveRoomCompleted(surface.roomCompleted);
      if (surface.draft) replaceWithRemote(surface.draft);
      else clearRemoteDraft();
    },
    [clearRemoteDraft, replaceWithRemote],
  );

  const handleSaveError = useCallback((error: unknown) => {
    setSaveError(
      error instanceof Error
        ? error.message
        : "점수를 저장하지 못했습니다. 다시 시도해 주세요.",
    );
  }, []);

  const runServerMutation = useCallback(
    (mutation: () => Promise<MatchDraftSaveResult>) => {
      setSaveError("");
      setServerPending(true);
      void mutation()
        .then((result) => {
          liveStore
            .getState()
            .receiveCanonicalSnapshot(
              result.snapshot,
              createBrowserUuidV7String(),
            );
          applyCurrentSavedMatchResult(
            result,
            () => liveStore.getState().revision,
            highestAppliedRevision,
            (current) => {
              const latest = liveStore.getState().snapshot;
              const latestMatch = latest.matches.find(
                (candidate) => candidate.id === match.id,
              );
              if (latestMatch)
                applySurface(
                  initialMatchRealtimeSnapshot(
                    latestMatch,
                    roomCode,
                    latest.room.phase === "completed",
                  ),
                );
              setSaveError(matchDraftSaveWarningMessage(current));
            },
          );
        })
        .catch(handleSaveError)
        .finally(() => setServerPending(false));
    },
    [applySurface, handleSaveError, liveStore, match.id, roomCode],
  );

  const ensureServer = useCallback(() => {
    const latestMatch = liveStore
      .getState()
      .snapshot.matches.find((candidate) => candidate.id === match.id);
    if (
      latestMatch?.status === "completed" ||
      latestMatch?.status === "corrected"
    )
      return;
    runServerMutation(() =>
      scorePort.ensureServer({
        matchId: match.id,
        roomCode,
        setIndex: activeSetIndex,
      }),
    );
  }, [
    activeSetIndex,
    liveStore,
    match.id,
    roomCode,
    runServerMutation,
    scorePort,
  ]);

  const swapServer = useCallback(() => {
    runServerMutation(() =>
      scorePort.swapServer({
        matchId: match.id,
        roomCode,
        setIndex: activeSetIndex,
      }),
    );
  }, [activeSetIndex, match.id, roomCode, runServerMutation, scorePort]);

  const saveDisplaySide = useCallback(
    (side: DisplaySide, input: { delta?: number; score?: number | null }) => {
      const mutationId = createBrowserUuidV7String();
      const payload = displaySideScoreChangeFromSnapshot(
        liveStore.getState().snapshot,
        {
          activeSetIndex,
          id: mutationId,
          matchId: match.id,
          side,
          swapped,
          ...input,
        },
      );
      if (!payload) return;
      const applyLocalOptimistic = optimisticEnabled && !liveRoomCompleted;
      if (applyLocalOptimistic) {
        liveStore.getState().receiveLocalDetailedScoreChange(payload);
      }

      void scorePort
        .saveScore(payload)
        .then((result) => {
          liveStore
            .getState()
            .receiveCanonicalSnapshot(result.snapshot, mutationId);
          applyCurrentSavedMatchResult(
            result,
            () => liveStore.getState().revision,
            highestAppliedRevision,
            (current) => {
              const latest = liveStore.getState().snapshot;
              const latestMatch = latest.matches.find(
                (candidate) => candidate.id === match.id,
              );
              if (latestMatch)
                applySurface(
                  initialMatchRealtimeSnapshot(
                    latestMatch,
                    roomCode,
                    latest.room.phase === "completed",
                  ),
                );
              setSaveError(matchDraftSaveWarningMessage(current));
            },
          );
        })
        .catch((error: unknown) => {
          if (applyLocalOptimistic) {
            liveStore.getState().rejectLocalMutation(mutationId);
          }
          handleSaveError(error);
        });
    },
    [
      activeSetIndex,
      applySurface,
      handleSaveError,
      match.id,
      roomCode,
      liveRoomCompleted,
      liveStore,
      optimisticEnabled,
      scorePort,
      swapped,
    ],
  );

  const stepDisplaySide = useCallback(
    (side: DisplaySide, delta: number) => saveDisplaySide(side, { delta }),
    [saveDisplaySide],
  );

  const setDisplaySide = useCallback(
    (side: DisplaySide, score: number | undefined) =>
      saveDisplaySide(side, { score: score ?? null }),
    [saveDisplaySide],
  );

  useEffect(() => {
    applySurface(initialMatchRealtimeSnapshot(match, roomCode, roomCompleted));
  }, [applySurface, match, roomCode, roomCompleted]);

  return {
    ensureServer,
    isRoomCompleted: liveRoomCompleted,
    saveError,
    setDisplaySide,
    serverPending,
    stepDisplaySide,
    swapServer,
  };
}
