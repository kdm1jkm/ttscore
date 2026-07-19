import { useCallback, useEffect, useRef, useState } from "react";
import {
  initialRoomEventSequence,
  type RoomEventSequenceState,
  receiveRoomRealtimeEvent,
  replaceRoomRealtimeSnapshot,
  requestRoomRealtimeRecovery,
} from "../../_live/room-live-model";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import {
  type DisplaySide,
  displaySideScoreChangeInput,
} from "./match-display-side";
import type { MatchScorePort } from "./match-score-port";
import {
  applyMatchRealtimeEvent,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  matchRealtimeSnapshotFromSaved,
  type SavedMatchStateTarget,
} from "./match-score-sync-model";

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  match,
  recover,
  realtimeKey,
  replaceWithRemote,
  revision,
  roomCode,
  roomCompleted,
  scorePort,
  swapped,
}: {
  activeSetIndex: number;
  clearRemoteDraft: () => void;
  match: MatchTableMatch;
  recover: () => void;
  realtimeKey: string;
  replaceWithRemote: SavedMatchStateTarget["replaceWithRemote"];
  revision: number;
  roomCode: string;
  roomCompleted: boolean;
  scorePort: MatchScorePort;
  swapped: boolean;
}) {
  const initialSurface = initialMatchRealtimeSnapshot(
    match,
    roomCode,
    roomCompleted,
  );
  const [liveRoomCompleted, setLiveRoomCompleted] = useState(roomCompleted);
  const [saveError, setSaveError] = useState("");
  const [serverPending, setServerPending] = useState(false);
  const sequenceRef = useRef<RoomEventSequenceState<MatchRealtimeSnapshot>>(
    initialRoomEventSequence(realtimeKey, revision, initialSurface),
  );
  const recoveryInFlightRef = useRef(false);

  const applySurface = useCallback(
    (surface: MatchRealtimeSnapshot) => {
      setLiveRoomCompleted(surface.roomCompleted);
      if (surface.draft) replaceWithRemote(surface.draft);
      else clearRemoteDraft();
    },
    [clearRemoteDraft, replaceWithRemote],
  );

  const startRecovery = useCallback(() => {
    sequenceRef.current = requestRoomRealtimeRecovery(sequenceRef.current);
    if (recoveryInFlightRef.current) return;
    recoveryInFlightRef.current = true;
    recover();
  }, [recover]);

  const applySavedState = useCallback(
    (saved: Awaited<ReturnType<MatchScorePort["saveScore"]>>) => {
      setSaveError("");
      const savedSurface = matchRealtimeSnapshotFromSaved(
        sequenceRef.current.snapshot,
        saved,
      );
      sequenceRef.current = replaceRoomRealtimeSnapshot(
        sequenceRef.current,
        saved.revision,
        savedSurface,
        (surface, event) =>
          applyMatchRealtimeEvent(surface, event, match.id, roomCode),
      );
      applySurface(sequenceRef.current.snapshot);
      if (sequenceRef.current.recoveryRequired) startRecovery();
    },
    [applySurface, match.id, roomCode, startRecovery],
  );

  const handleSaveError = useCallback(
    (error: unknown) => {
      setSaveError(
        error instanceof Error
          ? error.message
          : "점수를 저장하지 못했습니다. 다시 시도해 주세요.",
      );
      startRecovery();
    },
    [startRecovery],
  );

  const runServerMutation = useCallback(
    (
      mutation: () => Promise<Awaited<ReturnType<MatchScorePort["saveScore"]>>>,
    ) => {
      setSaveError("");
      setServerPending(true);
      void mutation()
        .then(applySavedState)
        .catch(handleSaveError)
        .finally(() => setServerPending(false));
    },
    [applySavedState, handleSaveError],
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
      void scorePort
        .saveScore(
          displaySideScoreChangeInput({
            activeSetIndex,
            matchId: match.id,
            roomCode,
            side,
            swapped,
            ...input,
          }),
        )
        .then(applySavedState)
        .catch(handleSaveError);
    },
    [
      activeSetIndex,
      applySavedState,
      handleSaveError,
      match.id,
      roomCode,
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
    const recoveredSurface = initialMatchRealtimeSnapshot(
      match,
      roomCode,
      roomCompleted,
    );
    sequenceRef.current = replaceRoomRealtimeSnapshot(
      sequenceRef.current,
      revision,
      recoveredSurface,
      (surface, event) =>
        applyMatchRealtimeEvent(surface, event, match.id, roomCode),
    );
    recoveryInFlightRef.current = false;
    applySurface(sequenceRef.current.snapshot);
    if (sequenceRef.current.recoveryRequired) startRecovery();
  }, [applySurface, match, revision, roomCode, roomCompleted, startRecovery]);

  useEffect(() => {
    return scorePort.subscribe(realtimeKey, {
      onEvent: (event) => {
        const previous = sequenceRef.current;
        sequenceRef.current = receiveRoomRealtimeEvent(
          previous,
          event,
          (surface, nextEvent) =>
            applyMatchRealtimeEvent(surface, nextEvent, match.id, roomCode),
        );
        if (sequenceRef.current.snapshot !== previous.snapshot) {
          applySurface(sequenceRef.current.snapshot);
        }
        if (sequenceRef.current.recoveryRequired) startRecovery();
      },
      onReconnect: startRecovery,
    });
  }, [applySurface, match.id, realtimeKey, roomCode, scorePort, startRecovery]);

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
