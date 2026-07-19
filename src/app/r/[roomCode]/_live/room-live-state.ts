import { useCallback, useEffect, useRef } from "react";
import { useStore } from "zustand";
import type { RoomSnapshot } from "@/domain/room-types";
import { createRoomLiveStore } from "./room-live-store";
import type { RoomRealtimePort } from "./room-realtime-port";

export function useRoomLiveState(
  initialSnapshot: RoomSnapshot,
  {
    enabled = true,
    realtime,
    recover,
  }: {
    enabled?: boolean;
    realtime: RoomRealtimePort;
    recover: () => void;
  },
) {
  const storeRef = useRef<ReturnType<typeof createRoomLiveStore> | null>(null);
  storeRef.current ??= createRoomLiveStore(initialSnapshot);
  const store = storeRef.current;
  const state = useStore(store);
  const recoveryInFlightRef = useRef(false);
  const realtimeKey = state.snapshot.room.realtimeKey;

  const startRecovery = useCallback(() => {
    if (recoveryInFlightRef.current) return;
    recoveryInFlightRef.current = true;
    recover();
  }, [recover]);

  useEffect(() => {
    store.getState().replaceSnapshot(initialSnapshot);
    recoveryInFlightRef.current = false;
  }, [initialSnapshot, store]);

  useEffect(() => {
    if (state.recoveryRequired) startRecovery();
  }, [startRecovery, state.recoveryRequired]);

  useEffect(() => {
    if (enabled === false) return;
    return realtime.subscribe(realtimeKey, {
      onEvent: (event) => store.getState().receiveEvent(event),
      onReconnect: () => store.getState().requestRecovery(),
    });
  }, [enabled, realtime, realtimeKey, store]);

  return state;
}
