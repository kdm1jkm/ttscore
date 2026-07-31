"use client";

import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useEffect, useRef } from "react";
import type { StoreApi } from "zustand";
import type { RoomSnapshot } from "../../../../domain/room/types.ts";
import { createRoomLiveStore, type RoomLiveStore } from "./room-live-store";
import {
  createRoomPollingController,
  type RoomPollingController,
} from "./room-polling-controller";
import type { RoomRealtimePort } from "./room-realtime-port";
import { supabaseRoomRealtime } from "./supabase-room-realtime";

export const RoomLiveStoreContext =
  createContext<StoreApi<RoomLiveStore> | null>(null);

export function RoomRealtimeProvider({
  children,
  initialSnapshot,
  realtime = supabaseRoomRealtime,
}: {
  children: ReactNode;
  initialSnapshot: RoomSnapshot;
  realtime?: RoomRealtimePort;
}) {
  const router = useRouter();
  const storeRef = useRef<StoreApi<RoomLiveStore> | null>(null);
  const pollingRef = useRef<RoomPollingController | null>(null);
  storeRef.current ??= createRoomLiveStore(initialSnapshot);
  const store = storeRef.current;

  useEffect(() => {
    if (store.getState().snapshot !== initialSnapshot) {
      store.getState().replaceSnapshot(initialSnapshot);
    }
    pollingRef.current?.snapshotReceived();
  }, [initialSnapshot, store]);

  useEffect(() => {
    return realtime.subscribe(initialSnapshot.room.realtimeKey, {
      onConnectionState: (connectionState) =>
        store.getState().receiveConnectionState(connectionState),
      onEvent: (event) => store.getState().receiveEvent(event),
      onSnapshotConvergenceRequested: () =>
        pollingRef.current?.refreshRequested(),
    });
  }, [initialSnapshot.room.realtimeKey, realtime, store]);

  useEffect(() => {
    const polling = createRoomPollingController({
      clearTimeout: (timer) => window.clearTimeout(timer as number),
      isVisible: () => document.visibilityState !== "hidden",
      random: Math.random,
      refresh: () => router.refresh(),
      setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
    });
    pollingRef.current = polling;
    const handleVisibilityChange = () => polling.visibilityChanged();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (pollingRef.current === polling) pollingRef.current = null;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      polling.dispose();
    };
  }, [router]);

  return (
    <RoomLiveStoreContext.Provider value={store}>
      {children}
    </RoomLiveStoreContext.Provider>
  );
}
