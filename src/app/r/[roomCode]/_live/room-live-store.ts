import type { StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type {
  RoomRealtimeLiveEvent,
  RoomRealtimeSnapshot,
} from "../../../../domain/room/events.ts";
import type { RoomSnapshot } from "../../../../domain/room/types.ts";
import {
  initialRoomLiveState,
  type LocalDetailedScoreChangeInput,
  type RoomLiveState,
  reduceRoomLiveState,
} from "./room-live-model.ts";
import type { RoomRealtimeConnectionState } from "./room-sync-policy";

export type RoomLiveStore = RoomLiveState & {
  receiveConnectionState: (state: RoomRealtimeConnectionState) => void;
  receiveEvent: (event: RoomRealtimeLiveEvent) => void;
  receiveCanonicalSnapshot: (
    snapshot: RoomRealtimeSnapshot,
    mutationId: string,
  ) => void;
  receiveLocalDetailedScoreChange: (
    input: LocalDetailedScoreChangeInput,
  ) => void;
  rejectLocalMutation: (mutationId: string) => void;
  replaceSnapshot: (snapshot: RoomSnapshot) => void;
};

export function createRoomLiveStore(
  snapshot: RoomSnapshot,
): StoreApi<RoomLiveStore> {
  return createStore<RoomLiveStore>((set, get) => ({
    ...initialRoomLiveState(snapshot),
    receiveConnectionState: (connectionState) => {
      set(
        reduceRoomLiveState(get(), {
          connectionState,
          type: "connection-state-received",
        }),
      );
    },
    receiveEvent: (event) => {
      set(
        reduceRoomLiveState(get(), {
          event,
          type: "event-received",
        }),
      );
    },
    receiveCanonicalSnapshot: (snapshot, mutationId) => {
      get().receiveEvent({
        status: "authoritative",
        mutationId,
        roomCode: snapshot.room.realtimeKey,
        revision: snapshot.revision,
        snapshot,
      });
    },
    receiveLocalDetailedScoreChange: (input) => {
      set(
        reduceRoomLiveState(get(), {
          input,
          type: "local-detailed-score-changed",
        }),
      );
    },
    rejectLocalMutation: (mutationId) => {
      set(
        reduceRoomLiveState(get(), {
          mutationId,
          type: "local-mutation-rejected",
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
  }));
}
