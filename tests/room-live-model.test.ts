import assert from "node:assert/strict";
import test from "node:test";
import {
  initialRoomLiveState,
  reduceRoomLiveState,
} from "../src/app/r/[roomCode]/room-live-model.ts";
import { createRoomLiveStore } from "../src/app/r/[roomCode]/room-live-store.ts";

const snapshot = {
  revision: 1,
  matches: [{ draft: null, id: "match-1" }],
  room: { code: "room-1", realtimeKey: "realtime-1" },
};

function scoreEvent(roomCode: string, revision: number) {
  return {
    type: "score-received" as const,
    event: {
      roomCode,
      revision,
      matchId: "match-1",
      kind: "draft" as const,
      refreshRoom: false,
      draft: {
        activeSetIndex: 0,
        matchId: "match-1",
        roomCode,
        sets: [{ playerAScore: revision, playerBScore: 0 }],
        updatedAt: revision,
      },
    },
  };
}

test("room live state accepts only newer score events for its room", () => {
  const initial = initialRoomLiveState(snapshot);
  assert.equal(reduceRoomLiveState(initial, scoreEvent("room-2", 2)), initial);
  const current = reduceRoomLiveState(initial, scoreEvent("realtime-1", 2));
  assert.equal(current.matchDrafts["match-1"]?.sets[0]?.playerAScore, 2);
  assert.equal(
    reduceRoomLiveState(current, scoreEvent("realtime-1", 2)),
    current,
  );
});

test("room live state rebuilds drafts from a newer persisted snapshot", () => {
  const nextSnapshot = {
    revision: 3,
    matches: [
      {
        draft: {
          activeSetIndex: 0,
          matchId: "match-1",
          roomCode: "room-1",
          sets: [{ playerAScore: 11, playerBScore: 8 }],
        },
        id: "match-1",
      },
    ],
    room: { code: "room-1", realtimeKey: "realtime-1" },
  };
  const state = reduceRoomLiveState(initialRoomLiveState(snapshot), {
    snapshot: nextSnapshot,
    type: "snapshot-replaced",
  });

  assert.deepEqual(state.matchDrafts["match-1"]?.sets, [
    { playerAScore: 11, playerBScore: 8 },
  ]);
  assert.equal(state.revision, 3);
});

test("Zustand room store applies socket events and refreshed snapshots", () => {
  const store = createRoomLiveStore(snapshot);
  store.getState().receiveScore(scoreEvent("realtime-1", 2).event);
  assert.equal(store.getState().revision, 2);
  assert.equal(
    store.getState().matchDrafts["match-1"]?.sets[0]?.playerAScore,
    2,
  );

  store.getState().replaceSnapshot({ ...snapshot, revision: 3 });
  assert.equal(store.getState().revision, 3);
  assert.deepEqual(store.getState().matchDrafts, {});
});
