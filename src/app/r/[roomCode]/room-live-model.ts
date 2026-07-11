import {
  isRoomMatchDraft,
  isRoomMatchDraftClear,
  type MatchDraft,
  type MatchDraftClearPayload,
  type MatchDrafts,
  matchDraftsFromSnapshot,
  type SnapshotWithMatchDrafts,
  withMatchDraft,
  withoutMatchDraft,
} from "./room-match-utils.ts";

export type RoomLiveState<Snapshot> = {
  matchDrafts: MatchDrafts;
  snapshot: Snapshot;
};

export type RoomLiveEvent<Snapshot> =
  | { snapshot: Snapshot; type: "snapshot-replaced" }
  | { draft: MatchDraft; type: "match-draft-received" }
  | { payload: MatchDraftClearPayload; type: "match-draft-cleared" };

type LiveSnapshot = SnapshotWithMatchDrafts & { room: { code: string } };

export function initialRoomLiveState<Snapshot extends LiveSnapshot>(
  snapshot: Snapshot,
): RoomLiveState<Snapshot> {
  return {
    matchDrafts: matchDraftsFromSnapshot(snapshot),
    snapshot,
  };
}

export function reduceRoomLiveState<Snapshot extends LiveSnapshot>(
  state: RoomLiveState<Snapshot>,
  event: RoomLiveEvent<Snapshot>,
): RoomLiveState<Snapshot> {
  if (event.type === "snapshot-replaced") {
    return initialRoomLiveState(event.snapshot);
  }

  const roomCode = state.snapshot.room.code;
  if (event.type === "match-draft-received") {
    return isRoomMatchDraft(event.draft, roomCode)
      ? {
          ...state,
          matchDrafts: withMatchDraft(state.matchDrafts, event.draft),
        }
      : state;
  }

  return isRoomMatchDraftClear(event.payload, roomCode)
    ? {
        ...state,
        matchDrafts: withoutMatchDraft(
          state.matchDrafts,
          event.payload.matchId,
        ),
      }
    : state;
}
