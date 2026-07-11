import assert from "node:assert/strict";
import test from "node:test";
import {
  initialRoomLiveState,
  reduceRoomLiveState,
} from "../src/app/r/[roomCode]/room-live-model.ts";

const snapshot = {
  matches: [{ draft: null, id: "match-1" }],
  room: { code: "room-1" },
};

test("room live state accepts only drafts belonging to the current room", () => {
  const initial = initialRoomLiveState(snapshot);
  const foreign = reduceRoomLiveState(initial, {
    draft: {
      activeSetIndex: 0,
      matchId: "match-1",
      roomCode: "room-2",
      sets: [],
    },
    type: "match-draft-received",
  });
  assert.equal(foreign, initial);

  const current = reduceRoomLiveState(initial, {
    draft: {
      activeSetIndex: 0,
      matchId: "match-1",
      roomCode: "room-1",
      sets: [{ playerAScore: 3, playerBScore: 2 }],
    },
    type: "match-draft-received",
  });
  assert.equal(current.matchDrafts["match-1"]?.sets[0]?.playerAScore, 3);
});

test("room live state rebuilds drafts from a refreshed persisted snapshot", () => {
  const nextSnapshot = {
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
    room: { code: "room-1" },
  };
  const state = reduceRoomLiveState(initialRoomLiveState(snapshot), {
    snapshot: nextSnapshot,
    type: "snapshot-replaced",
  });

  assert.deepEqual(state.matchDrafts["match-1"]?.sets, [
    { playerAScore: 11, playerBScore: 8 },
  ]);
});
