import type { StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type { RoomRealtimeEvent } from "@/domain/room-events";
import type { RoomSnapshot } from "@/domain/room-types";
import {
  initialRoomLiveState,
  type RoomLiveState,
  reduceRoomLiveState,
} from "./room-live-model.ts";

export type RoomLiveStore = RoomLiveState & {
  receiveEvent: (event: RoomRealtimeEvent) => void;
  replaceSnapshot: (snapshot: RoomSnapshot) => void;
  requestRecovery: () => void;
};

export function createRoomLiveStore(
  snapshot: RoomSnapshot,
): StoreApi<RoomLiveStore> {
  return createStore<RoomLiveStore>((set, get) => ({
    ...initialRoomLiveState(snapshot),
    receiveEvent: (event) => {
      set(
        reduceRoomLiveState(get(), {
          event,
          type: "event-received",
        }),
      );
    },
    replaceSnapshot: (nextSnapshot) => {
      set(
        reduceRoomLiveState(get(), {
          snapshot: nextSnapshot,
          type: "snapshot-replaced",
        }),
      );
    },
    requestRecovery: () => {
      set(reduceRoomLiveState(get(), { type: "recovery-requested" }));
    },
  }));
}
