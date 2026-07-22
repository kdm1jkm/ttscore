import type { StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type { RoomRealtimeLiveEvent } from "@/domain/room-events";
import type { RoomSnapshot } from "@/domain/room-types";
import {
  initialRoomLiveState,
  type LocalDetailedScoreChangeInput,
  type RoomLiveState,
  reduceRoomLiveState,
} from "./room-live-model.ts";

export type RoomLiveStore = RoomLiveState & {
  receiveEvent: (event: RoomRealtimeLiveEvent) => void;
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
    receiveEvent: (event) => {
      set(
        reduceRoomLiveState(get(), {
          event,
          type: "event-received",
        }),
      );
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
