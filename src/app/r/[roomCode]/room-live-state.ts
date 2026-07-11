"use client";

import { useEffect, useReducer } from "react";
import { initialRoomLiveState, reduceRoomLiveState } from "./room-live-model";
import type { SnapshotWithMatchDrafts } from "./room-match-utils";
import type { RoomRealtimePort } from "./room-realtime-port";

type LiveSnapshot = SnapshotWithMatchDrafts & {
  room: { code: string };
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
  const [state, dispatch] = useReducer(
    reduceRoomLiveState<Snapshot>,
    initialSnapshot,
    initialRoomLiveState,
  );
  const roomCode = state.snapshot.room.code;

  useEffect(() => {
    dispatch({ snapshot: initialSnapshot, type: "snapshot-replaced" });
  }, [initialSnapshot]);

  useEffect(() => {
    return realtime.subscribe(roomCode, {
      onDraft: (draft) => dispatch({ draft, type: "match-draft-received" }),
      onDraftClear: (payload) =>
        dispatch({ payload, type: "match-draft-cleared" }),
      onRefresh: refresh,
    });
  }, [realtime, refresh, roomCode]);

  return state;
}
