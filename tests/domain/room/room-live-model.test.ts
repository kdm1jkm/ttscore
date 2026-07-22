import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  initialRoomLiveState,
  reduceRoomLiveState,
} from "../../../src/app/r/[roomCode]/_live/room-live-model.ts";
import { createRoomLiveStore } from "../../../src/app/r/[roomCode]/_live/room-live-store.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
  RoomRealtimeSnapshot,
} from "../../../src/domain/room-events.ts";
import type { RoomSnapshot } from "../../../src/domain/room-types.ts";

const accessCode = "A".repeat(22);
const realtimeKey = "0190f000-0000-7000-8000-000000000010";
const memberA = {
  id: "0190f000-0000-7000-8000-000000000001",
  displayName: "Alpha",
  skillLevel: 10,
};
const memberB = {
  id: "0190f000-0000-7000-8000-000000000002",
  displayName: "Beta",
  skillLevel: 8,
  affiliation: "East",
};

function initialSnapshot(): RoomSnapshot {
  return {
    revision: 1,
    room: {
      access: "edit",
      code: accessCode,
      name: "League",
      realtimeKey,
      archived: false,
      shareUrl: `https://example.com/r/${accessCode}`,
      shareUrls: {
        edit: `https://example.com/r/${accessCode}`,
        view: `https://example.com/r/${"B".repeat(22)}`,
      },
      matchFormat: "FT2",
      phase: "setup",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: false },
      scoreMode: "detailed",
    },
    members: [memberA],
    matches: [],
    standings: [],
  };
}

function canonicalSnapshot(
  overrides: Partial<RoomRealtimeSnapshot["room"]> = {},
): RoomRealtimeSnapshot {
  return {
    revision: 2,
    room: {
      code: realtimeKey,
      realtimeKey,
      name: "Friday League",
      matchFormat: "FT2",
      phase: "setup",
      archived: false,
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: false },
      scoreMode: "detailed",
      ...overrides,
    },
    members: [memberA, memberB],
    matches: [],
    standings: [],
  };
}

function provisional(
  mutationId: string,
  change: RoomRealtimeChange,
  baseRevision = 1,
): RoomRealtimeLiveEvent {
  return {
    status: "provisional",
    mutationId,
    roomCode: realtimeKey,
    baseRevision,
    change,
  };
}

function authoritative(
  mutationId: string,
  snapshot = canonicalSnapshot(),
): RoomRealtimeLiveEvent {
  return {
    status: "authoritative",
    mutationId,
    roomCode: realtimeKey,
    revision: snapshot.revision,
    snapshot,
  };
}

function rejected(
  mutationId: string,
  reason: "conflict" | "storage-failed" | "broadcast-failed" = "conflict",
): RoomRealtimeLiveEvent {
  return {
    status: "rejected",
    mutationId,
    roomCode: realtimeKey,
    baseRevision: 1,
    reason,
  };
}

function receive(
  state: ReturnType<typeof initialRoomLiveState>,
  event: RoomRealtimeLiveEvent,
) {
  return reduceRoomLiveState(state, { event, type: "event-received" });
}

describe("domain / room / room live model", () => {
  test("provisional delta applies immediately without advancing revision", () => {
    const initial = initialRoomLiveState(initialSnapshot());
    const event = provisional("0190f000-0000-7000-8000-000000000099", {
      kind: "member.added",
      member: memberB,
    });

    const state = receive(initial, event);
    assert.equal(state.revision, 1);
    assert.equal(state.snapshot.revision, 1);
    assert.equal(state.pendingMutations.size, 1);
    assert.deepEqual(state.snapshot.members, [memberA, memberB]);
    assert.equal(receive(state, event), state);
    assert.equal(
      receive(state, {
        ...event,
        mutationId: "0190f000-0000-7000-8000-000000000100",
        roomCode: "B".repeat(22),
      }),
      state,
    );
  });

  test("authoritative snapshot replaces mutable state and preserves access fields", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    let state = receive(
      initialRoomLiveState(initialSnapshot()),
      provisional(mutationId, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    state = receive(
      state,
      authoritative(
        mutationId,
        canonicalSnapshot({
          name: "Updated League",
          scoreMode: "winner_only",
          archived: true,
        }),
      ),
    );

    assert.equal(state.revision, 2);
    assert.equal(state.snapshot.revision, 2);
    assert.equal(state.pendingMutations.size, 0);
    assert.equal(state.snapshot.room.code, accessCode);
    assert.equal(state.snapshot.room.access, "edit");
    assert.equal(
      state.snapshot.room.shareUrl,
      `https://example.com/r/${accessCode}`,
    );
    assert.equal(state.snapshot.room.name, "Updated League");
    assert.equal(state.snapshot.room.scoreMode, "winner_only");
    assert.equal(state.snapshot.room.archived, true);
    assert.deepEqual(state.snapshot.members, [memberA, memberB]);
  });

  test("rejected mutation rolls back the provisional delta", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    let state = receive(
      initialRoomLiveState(initialSnapshot()),
      provisional(mutationId, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    assert.equal(state.snapshot.room.scoreMode, "winner_only");

    state = receive(state, rejected(mutationId));
    assert.equal(state.revision, 1);
    assert.equal(state.pendingMutations.size, 0);
    assert.equal(state.snapshot.room.scoreMode, "detailed");
  });

  test("broadcast failure rejection permits the later authoritative snapshot", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    let state = receive(
      initialRoomLiveState(initialSnapshot()),
      provisional(mutationId, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    state = receive(state, rejected(mutationId, "broadcast-failed"));
    assert.equal(state.snapshot.room.scoreMode, "detailed");

    state = receive(
      state,
      authoritative(
        mutationId,
        canonicalSnapshot({ scoreMode: "winner_only" }),
      ),
    );
    assert.equal(state.revision, 2);
    assert.equal(state.snapshot.room.scoreMode, "winner_only");
  });

  test("stale authoritative snapshots do not move the live revision backward", () => {
    let state = receive(
      initialRoomLiveState(initialSnapshot()),
      authoritative(
        "0190f000-0000-7000-8000-000000000099",
        canonicalSnapshot({ name: "Newest" }),
      ),
    );
    const current = state;
    state = receive(
      state,
      authoritative("0190f000-0000-7000-8000-000000000100", {
        ...canonicalSnapshot({ name: "Stale" }),
        revision: 1,
      }),
    );
    assert.equal(state.revision, 2);
    assert.equal(state.snapshot.room.name, "Newest");
    assert.notEqual(state, current);
  });

  test("stale provisional deltas never overwrite newer authoritative state", () => {
    let state = receive(
      initialRoomLiveState(initialSnapshot()),
      authoritative(
        "0190f000-0000-7000-8000-000000000099",
        canonicalSnapshot({ scoreMode: "winner_only" }),
      ),
    );
    state = receive(
      state,
      provisional(
        "0190f000-0000-7000-8000-000000000100",
        {
          kind: "room.score-mode-updated",
          scoreMode: "detailed",
        },
        1,
      ),
    );

    assert.equal(state.revision, 2);
    assert.equal(state.pendingMutations.size, 0);
    assert.equal(state.snapshot.room.scoreMode, "winner_only");
  });

  test("future provisional deltas wait for authoritative convergence", () => {
    const state = receive(
      initialRoomLiveState(initialSnapshot()),
      provisional(
        "0190f000-0000-7000-8000-000000000099",
        {
          kind: "member.added",
          member: memberB,
        },
        2,
      ),
    );

    assert.equal(state.revision, 1);
    assert.equal(state.pendingMutations.size, 0);
    assert.deepEqual(state.snapshot.members, [memberA]);
  });

  test("full snapshot replacement is the only refresh boundary and clears pending state", () => {
    const initial = initialRoomLiveState(initialSnapshot());
    const pending = receive(
      initial,
      provisional("0190f000-0000-7000-8000-000000000099", {
        kind: "member.added",
        member: memberB,
      }),
    );
    const refreshed = {
      ...initialSnapshot(),
      revision: 3,
      members: [memberA, memberB],
    };
    const state = reduceRoomLiveState(pending, {
      snapshot: refreshed,
      type: "snapshot-replaced",
    });

    assert.equal(state.revision, 3);
    assert.equal(state.pendingMutations.size, 0);
    assert.deepEqual(state.snapshot.members, [memberA, memberB]);
  });

  test("Zustand room store applies live events without reconnect recovery", () => {
    const store = createRoomLiveStore(initialSnapshot());
    store.getState().receiveEvent(
      provisional("0190f000-0000-7000-8000-000000000099", {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    assert.equal(store.getState().revision, 1);
    assert.equal(store.getState().snapshot.room.scoreMode, "winner_only");
    assert.equal("recoveryRequired" in store.getState(), false);
  });
});
