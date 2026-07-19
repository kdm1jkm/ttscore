import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  initialRoomRealtimeState,
  type RoomRealtimeProjection,
  type RoomRealtimeState,
  receiveRoomRealtimeLiveEvent,
  replaceRoomRealtimeStateSnapshot,
} from "../../_live/room-live-model";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import {
  type DisplaySide,
  displaySideScoreChangeInput,
} from "./match-display-side";
import type { MatchScorePort } from "./match-score-port";
import {
  applyMatchRealtimeChange,
  applyMatchRealtimeSnapshot,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  type SavedMatchStateTarget,
} from "./match-score-sync-model";

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  match,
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
  const projection = useMemo<RoomRealtimeProjection<MatchRealtimeSnapshot>>(
    () => ({
      applyChange: (surface, change) =>
        applyMatchRealtimeChange(surface, change, match.id, roomCode),
      applySnapshot: (surface, incoming) =>
        applyMatchRealtimeSnapshot(surface, incoming, match.id, roomCode),
    }),
    [match.id, roomCode],
  );
  const stateRef = useRef<RoomRealtimeState<MatchRealtimeSnapshot> | null>(
    null,
  );
  stateRef.current ??= initialRoomRealtimeState(
    realtimeKey,
    revision,
    initialSurface,
  );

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
    (
      mutation: () => Promise<Awaited<ReturnType<MatchScorePort["saveScore"]>>>,
    ) => {
      setSaveError("");
      setServerPending(true);
      void mutation()
        .then(() => setSaveError(""))
        .catch(handleSaveError)
        .finally(() => setServerPending(false));
    },
    [handleSaveError],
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
        .then(() => setSaveError(""))
        .catch(handleSaveError);
    },
    [activeSetIndex, handleSaveError, match.id, roomCode, scorePort, swapped],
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
    const state = stateRef.current;
    if (!state) return;
    const refreshedSurface = initialMatchRealtimeSnapshot(
      match,
      roomCode,
      roomCompleted,
    );
    const next = replaceRoomRealtimeStateSnapshot(
      state,
      revision,
      refreshedSurface,
    );
    stateRef.current = next;
    applySurface(next.snapshot);
  }, [applySurface, match, revision, roomCode, roomCompleted]);

  useEffect(() => {
    return scorePort.subscribe(realtimeKey, {
      onEvent: (event) => {
        const previous = stateRef.current;
        if (!previous) return;
        const next = receiveRoomRealtimeLiveEvent(previous, event, projection);
        stateRef.current = next;
        if (next.snapshot !== previous.snapshot) {
          applySurface(next.snapshot);
        }
      },
    });
  }, [applySurface, projection, realtimeKey, scorePort]);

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
