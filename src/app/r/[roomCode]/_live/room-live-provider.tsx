"use client";

import { createContext, type ReactNode, useEffect, useRef } from "react";
import type { StoreApi } from "zustand";
import type { RoomSnapshot } from "@/domain/room-types";
import { createRoomLiveStore, type RoomLiveStore } from "./room-live-store";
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
  const storeRef = useRef<StoreApi<RoomLiveStore> | null>(null);
  storeRef.current ??= createRoomLiveStore(initialSnapshot);
  const store = storeRef.current;

  useEffect(() => {
    if (store.getState().snapshot !== initialSnapshot) {
      store.getState().replaceSnapshot(initialSnapshot);
    }
  }, [initialSnapshot, store]);

  useEffect(() => {
    return realtime.subscribe(initialSnapshot.room.realtimeKey, {
      onDiagnostic: (diagnostic) =>
        store.getState().receiveDiagnostic(diagnostic),
      onEvent: (event) => store.getState().receiveEvent(event),
    });
  }, [initialSnapshot.room.realtimeKey, realtime, store]);

  return (
    <RoomLiveStoreContext.Provider value={store}>
      {children}
    </RoomLiveStoreContext.Provider>
  );
}
