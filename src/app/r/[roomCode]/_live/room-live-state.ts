import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import type { RoomSnapshot } from "@/domain/room-types";
import { createRoomLiveStore } from "./room-live-store";
import type { RoomRealtimePort } from "./room-realtime-port";

export function useRoomLiveState(
  initialSnapshot: RoomSnapshot,
  {
    enabled = true,
    realtime,
  }: {
    enabled?: boolean;
    realtime: RoomRealtimePort;
  },
) {
  const storeRef = useRef<ReturnType<typeof createRoomLiveStore> | null>(null);
  storeRef.current ??= createRoomLiveStore(initialSnapshot);
  const store = storeRef.current;
  const state = useStore(store);
  const realtimeKey = state.snapshot.room.realtimeKey;

  useEffect(() => {
    store.getState().replaceSnapshot(initialSnapshot);
  }, [initialSnapshot, store]);

  useEffect(() => {
    if (enabled === false) return;
    return realtime.subscribe(realtimeKey, {
      onEvent: (event) => store.getState().receiveEvent(event),
    });
  }, [enabled, realtime, realtimeKey, store]);

  return state;
}
