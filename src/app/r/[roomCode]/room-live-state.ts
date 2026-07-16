import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { createRoomLiveStore } from "./room-live-store";
import type { SnapshotWithMatchDrafts } from "./room-match-utils";
import type { RoomRealtimePort } from "./room-realtime-port";

type LiveSnapshot = SnapshotWithMatchDrafts & {
  revision: number;
  room: { code: string; realtimeKey: string };
};

export function useRoomLiveState<Snapshot extends LiveSnapshot>(
  initialSnapshot: Snapshot,
  {
    realtime,
    refresh,
  }: {
    realtime: RoomRealtimePort;
    refresh: () => void;
  },
) {
  const storeRef = useRef<ReturnType<
    typeof createRoomLiveStore<Snapshot>
  > | null>(null);
  storeRef.current ??= createRoomLiveStore(initialSnapshot);
  const store = storeRef.current;
  const state = useStore(store);
  const revisionRef = useRef(state.revision);
  revisionRef.current = state.revision;
  const realtimeKey = state.snapshot.room.realtimeKey;

  useEffect(() => {
    store.getState().replaceSnapshot(initialSnapshot);
  }, [initialSnapshot, store]);

  useEffect(() => {
    return realtime.subscribe(realtimeKey, {
      onDocumentChanged: (event) => {
        if (
          event.roomCode === realtimeKey &&
          event.revision > revisionRef.current
        ) {
          refresh();
        }
      },
      onReconnect: refresh,
      onScore: (event) => {
        store.getState().receiveScore(event);
        if (event.refreshRoom && event.revision > revisionRef.current) {
          refresh();
        }
      },
    });
  }, [realtime, refresh, realtimeKey, store]);

  return state;
}
