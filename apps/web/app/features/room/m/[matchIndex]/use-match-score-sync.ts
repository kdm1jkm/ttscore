import { useState } from "react";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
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
export function useMatchScoreSync({
  activeSetIndex,
  match,
  optimisticEnabled,
  roomCompleted,
  swapped,
}: {
  activeSetIndex: number;
  match: MatchTableMatch;
  optimisticEnabled: boolean;
  roomCompleted: boolean;
  swapped: boolean;
}) {
  const { editScores, sendServer } = useRoomSyncActions(),
    store = useRoomSyncStoreApi(),
    connection = useRoomConnection(),
    hasPendingMatchSave = useMatchHasPendingSave(match.id);
  const [saveError, setSaveError] = useState(""),
    [serverPending, setPending] = useState(false);
  function report(e: unknown) {
    setSaveError(e instanceof Error ? e.message : "저장하지 못했습니다.");
  }
  function change(side: DisplaySide, value: number, absolute: boolean) {
    if (!optimisticEnabled) return;
    const m = store.getState().snapshot.matches.find((m) => m.id === match.id),
      set =
        m?.draft?.sets[activeSetIndex] ??
        m?.sets[activeSetIndex] ??
        m?.remainingSets?.[activeSetIndex - m.sets.length];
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
