import type { RoomScoreChangedEvent } from "@/domain/room-events";
import {
  type MatchDrafts,
  matchDraftsFromSnapshot,
  type SnapshotWithMatchDrafts,
  withMatchDraft,
  withoutMatchDraft,
} from "./room-match-utils.ts";

export type RoomLiveState<Snapshot> = {
  matchDrafts: MatchDrafts;
  revision: number;
  snapshot: Snapshot;
};

export type RoomLiveEvent<Snapshot> =
  | { snapshot: Snapshot; type: "snapshot-replaced" }
  | { event: RoomScoreChangedEvent; type: "score-received" };

type LiveSnapshot = SnapshotWithMatchDrafts & {
  revision: number;
  room: { code: string; realtimeKey: string };
};

export function initialRoomLiveState<Snapshot extends LiveSnapshot>(
  snapshot: Snapshot,
): RoomLiveState<Snapshot> {
  return {
    matchDrafts: matchDraftsFromSnapshot(snapshot),
    revision: snapshot.revision,
    snapshot,
  };
}

export function reduceRoomLiveState<Snapshot extends LiveSnapshot>(
  state: RoomLiveState<Snapshot>,
  event: RoomLiveEvent<Snapshot>,
): RoomLiveState<Snapshot> {
  if (event.type === "snapshot-replaced") {
    return event.snapshot.revision < state.revision
      ? state
      : initialRoomLiveState(event.snapshot);
  }

  const score = event.event;
  if (
    score.roomCode !== state.snapshot.room.realtimeKey ||
    score.revision <= state.revision
  ) {
    return state;
  }

  return {
    ...state,
    revision: score.revision,
    matchDrafts:
      score.kind === "clear" || !score.draft
        ? withoutMatchDraft(state.matchDrafts, score.matchId)
        : withMatchDraft(state.matchDrafts, score.draft),
  };
}
