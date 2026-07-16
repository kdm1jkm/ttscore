import type { StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type { RoomScoreChangedEvent } from "@/domain/room-events";
import {
  initialRoomLiveState,
  type RoomLiveState,
  reduceRoomLiveState,
} from "./room-live-model.ts";
import type { SnapshotWithMatchDrafts } from "./room-match-utils.ts";

type LiveSnapshot = SnapshotWithMatchDrafts & {
  revision: number;
  room: { code: string; realtimeKey: string };
};

export type RoomLiveStore<Snapshot extends LiveSnapshot> =
  RoomLiveState<Snapshot> & {
    receiveScore: (event: RoomScoreChangedEvent) => void;
    replaceSnapshot: (snapshot: Snapshot) => void;
  };

export function createRoomLiveStore<Snapshot extends LiveSnapshot>(
  snapshot: Snapshot,
): StoreApi<RoomLiveStore<Snapshot>> {
  return createStore<RoomLiveStore<Snapshot>>((set, get) => ({
    ...initialRoomLiveState(snapshot),
    receiveScore: (event) => {
      const current = get();
      set(
        reduceRoomLiveState(current, {
          event,
          type: "score-received",
        }),
      );
    },
    replaceSnapshot: (nextSnapshot) => {
      const current = get();
      set(
        reduceRoomLiveState(current, {
          snapshot: nextSnapshot,
          type: "snapshot-replaced",
        }),
      );
    },
  }));
}
