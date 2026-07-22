"use client";

import { useContext } from "react";
import { useStore } from "zustand";
import { RoomLiveStoreContext } from "./room-live-provider";

export function useRoomLiveState() {
  const store = useContext(RoomLiveStoreContext);

  if (!store) {
    throw new Error(
      "useRoomLiveState must be used inside RoomRealtimeProvider",
    );
  }

  return useStore(store);
}

export function useRoomLiveStoreApi() {
  const store = useContext(RoomLiveStoreContext);

  if (!store) {
    throw new Error(
      "useRoomLiveStoreApi must be used inside RoomRealtimeProvider",
    );
  }

  return store;
}
