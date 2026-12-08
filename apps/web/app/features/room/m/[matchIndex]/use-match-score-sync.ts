import { useEffect, useState } from "react";
import type {
  MatchDraft,
  MatchTableMatch,
} from "../../_matches/room-match-utils";
import {
  useMatchHasPendingSave,
  useRoomConnection,
  useRoomSyncActions,
  useRoomSyncStoreApi,
} from "../../sync/room-sync-provider";
import {
  type DisplaySide,
  displaySideScoreChangeInput,
} from "./match-display-side";
import { initialMatchRealtimeSnapshot } from "./match-score-sync-model";
export function useMatchScoreSync({
  activeSetIndex,
  clearRemoteDraft,
  match,
  replaceWithRemote,
  optimisticEnabled,
  roomCode,
  roomCompleted,
  swapped,
}: {
  activeSetIndex: number;
  clearRemoteDraft: () => void;
  match: MatchTableMatch;
  replaceWithRemote: (draft: MatchDraft) => void;
  optimisticEnabled: boolean;
  roomCode: string;
  roomCompleted: boolean;
  swapped: boolean;
}) {
  const { editScores, sendServer } = useRoomSyncActions(),
    store = useRoomSyncStoreApi(),
    connection = useRoomConnection(),
    hasPendingMatchSave = useMatchHasPendingSave(match.id);
  const [saveError, setSaveError] = useState(""),
    [serverPending, setPending] = useState(false);
  useEffect(() => {
    const { draft } = initialMatchRealtimeSnapshot(
      match,
      roomCode,
      roomCompleted,
    );
    if (draft) replaceWithRemote(draft);
    else clearRemoteDraft();
  }, [match, roomCode, roomCompleted, replaceWithRemote, clearRemoteDraft]);
  function report(e: unknown) {
    setSaveError(e instanceof Error ? e.message : "저장하지 못했습니다.");
  }
  function change(side: DisplaySide, value: number, absolute: boolean) {
    if (!optimisticEnabled) return;
    const m = store.getState().snapshot.matches.find((m) => m.id === match.id),
      set = (m?.draft?.sets ?? m?.sets)?.[activeSetIndex];
    const change = displaySideScoreChangeInput({
      activeSetIndex,
      side,
      swapped,
      currentSet: set ?? {},
      ...(absolute ? { score: value } : { delta: value }),
    });
    if (change.delta) {
      setSaveError("");
      void editScores(match.id, [change]).catch(report);
    }
  }
  function server(action: "ensure" | "swap") {
    setPending(true);
    setSaveError("");
    void sendServer({ action, matchId: match.id, setIndex: activeSetIndex })
      .catch(report)
      .finally(() => setPending(false));
  }
  return {
    ensureServer: () => server("ensure"),
    swapServer: () => server("swap"),
    serverPending,
    saveError,
    connection,
    hasPendingSave: hasPendingMatchSave || serverPending,
    isRoomCompleted: roomCompleted,
    stepDisplaySide: (s: DisplaySide, d: number) => change(s, d, false),
    setDisplaySide: (s: DisplaySide, v: number | undefined) =>
      change(s, v ?? 0, true),
  };
}
