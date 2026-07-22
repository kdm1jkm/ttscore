import { useCallback, useEffect, useState } from "react";
import type { DraftSetScore } from "@/domain/room-scoring";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import {
  type DisplaySide,
  displaySideScoreChangeInput,
} from "./match-display-side";
import type { MatchScorePort } from "./match-score-port";
import {
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  type SavedMatchStateTarget,
} from "./match-score-sync-model";

export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  currentSet,
  match,
  replaceWithRemote,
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
  roomCode: string;
  roomCompleted: boolean;
  scorePort: MatchScorePort;
  swapped: boolean;
}) {
  const [liveRoomCompleted, setLiveRoomCompleted] = useState(roomCompleted);
  const [saveError, setSaveError] = useState("");
  const [serverPending, setServerPending] = useState(false);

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
            currentSet,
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
    [
      activeSetIndex,
      currentSet,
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
