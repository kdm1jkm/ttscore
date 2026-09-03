import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserUuidV7String } from "@/lib/uuid-v7";
import type { MatchDraftSaveResult } from "../../../../../domain/room/match-results.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";
import { useRoomLiveStoreApi } from "../../_live/room-live-state";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import {
  type DisplaySide,
  displaySideScoreChangeInput,
} from "./match-display-side";
import type { MatchScorePort } from "./match-score-port";
import {
  applyCurrentSavedMatchResult,
  applySavedMatchState,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  matchDraftSaveWarningMessage,
  type SavedMatchStateTarget,
} from "./match-score-sync-model";

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  currentSet,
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
  currentSet: DraftSetScore;
  match: MatchTableMatch;
  replaceWithRemote: SavedMatchStateTarget["replaceWithRemote"];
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
          applyCurrentSavedMatchResult(
            result,
            () => liveStore.getState().revision,
            highestAppliedRevision,
            (current) => {
              applySavedMatchState(current, {
                clearRemoteDraft,
                replaceWithRemote,
              });
              setSaveError(matchDraftSaveWarningMessage(current));
            },
          );
        })
        .catch(handleSaveError)
        .finally(() => setServerPending(false));
    },
    [clearRemoteDraft, handleSaveError, liveStore, replaceWithRemote],
  );

  const ensureServer = useCallback(() => {
    runServerMutation(() =>
      scorePort.ensureServer({
        matchId: match.id,
        roomCode,
        setIndex: activeSetIndex,
      }),
    );
  }, [activeSetIndex, match.id, roomCode, runServerMutation, scorePort]);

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
      const payload = displaySideScoreChangeInput({
        activeSetIndex,
        clientMutationId: mutationId,
        currentSet,
        matchId: match.id,
        roomCode,
        side,
        swapped,
        ...input,
      });
      const applyLocalOptimistic = optimisticEnabled && !liveRoomCompleted;
      if (applyLocalOptimistic) {
        liveStore.getState().receiveLocalDetailedScoreChange({
          ...payload,
          mutationId,
        });
      }

      void scorePort
        .saveScore(payload)
        .then((result) => {
          applyCurrentSavedMatchResult(
            result,
            () => liveStore.getState().revision,
            highestAppliedRevision,
            (current) => {
              applySavedMatchState(current, {
                clearRemoteDraft,
                replaceWithRemote,
              });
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
      clearRemoteDraft,
      currentSet,
      handleSaveError,
      match.id,
      roomCode,
      liveRoomCompleted,
      liveStore,
      optimisticEnabled,
      replaceWithRemote,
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
