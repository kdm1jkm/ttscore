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
} from "../../../src/domain/room/events.ts";
import type { RoomSnapshot } from "../../../src/domain/room/types.ts";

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
const matchId = "0190f000-0000-7000-8000-000000000011";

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

function snapshotWithMatch(overrides: Partial<RoomSnapshot["room"]> = {}) {
  return {
    ...initialSnapshot(),
    members: [memberA, memberB],
    matches: [
      {
        draft: null,
        id: matchId,
        player_a_member_id: memberA.id,
        player_a_name: memberA.displayName,
        player_b_member_id: memberB.id,
        player_b_name: memberB.displayName,
        round_index: 1,
        sequence_index: 1,
        sets: [],
        status: "scheduled" as const,
      },
    ],
    room: {
      ...initialSnapshot().room,
      phase: "league" as const,
      ...overrides,
    },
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

  test("realtime connection states are observable and preserved by live events", () => {
    let state = reduceRoomLiveState(initialRoomLiveState(initialSnapshot()), {
      connectionState: "retrying",
      type: "connection-state-received",
    });
    assert.equal(state.realtimeConnectionState, "retrying");

    state = receive(
      state,
      provisional("0190f000-0000-7000-8000-000000000099", {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    assert.equal(state.realtimeConnectionState, "retrying");
  });

  test("local detailed score optimistic event applies before server echo", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    const state = reduceRoomLiveState(
      initialRoomLiveState(snapshotWithMatch()),
      {
        input: {
          delta: 1,
          intent: "step",
          matchId,
          mutationId,
          observedScore: 0,
          player: "A",
          roomCode: accessCode,
          score: 1,
          setIndex: 0,
        },
        type: "local-detailed-score-changed",
      },
    );

    assert.equal(state.revision, 1);
    assert.equal(state.pendingMutations.size, 1);
    assert.equal(state.snapshot.matches[0]?.draft?.sets[0]?.playerAScore, 1);
    assert.equal(state.matchDrafts[matchId]?.sets[0]?.playerAScore, 1);

    const localEvent = state.pendingMutations.get(mutationId);
    assert.ok(localEvent);
    assert.equal(receive(state, localEvent), state);
  });

  test("newer authoritative match supersedes an older pending full-match projection", () => {
    const pendingMutationId = "0190f000-0000-7000-8000-000000000099";
    let state = reduceRoomLiveState(initialRoomLiveState(snapshotWithMatch()), {
      input: {
        delta: 1,
        intent: "step",
        matchId,
        mutationId: pendingMutationId,
        observedScore: 0,
        player: "A",
        roomCode: accessCode,
        score: 1,
        setIndex: 0,
      },
      type: "local-detailed-score-changed",
    });
    const canonical = snapshotWithMatch();
    state = receive(
      state,
      authoritative("0190f000-0000-7000-8000-000000000100", {
        revision: 2,
        room: {
          code: realtimeKey,
          realtimeKey,
          name: canonical.room.name,
          archived: canonical.room.archived,
          matchFormat: canonical.room.matchFormat,
          phase: canonical.room.phase,
          scoringRule: canonical.room.scoringRule,
          handicap: canonical.room.handicap,
          scoreMode: canonical.room.scoreMode,
        },
        members: canonical.members,
        matches: [
          {
            ...canonical.matches[0],
            draft: {
              activeSetIndex: 0,
              matchId,
              roomCode: realtimeKey,
              sets: [{ playerAScore: 2, playerBScore: 0 }],
              updatedAt: 2,
            },
            sets: [],
            status: "in_progress",
          },
        ],
        standings: [],
      }),
    );

    assert.equal(state.revision, 2);
    assert.equal(state.pendingMutations.has(pendingMutationId), false);
    assert.equal(state.snapshot.matches[0]?.draft?.sets[0]?.playerAScore, 2);
  });

  test("local detailed score optimistic rollback removes pending draft", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    const pending = reduceRoomLiveState(
      initialRoomLiveState(snapshotWithMatch()),
      {
        input: {
          delta: 1,
          intent: "step",
          matchId,
          mutationId,
          observedScore: 0,
          player: "A",
          roomCode: accessCode,
          score: 1,
          setIndex: 0,
        },
        type: "local-detailed-score-changed",
      },
    );
    const state = reduceRoomLiveState(pending, {
      mutationId,
      type: "local-mutation-rejected",
    });

    assert.equal(state.pendingMutations.size, 0);
    assert.equal(state.snapshot.matches[0]?.draft, null);
    assert.equal(state.matchDrafts[matchId], undefined);
  });

  test("local detailed score optimistic event is skipped for view access", () => {
    const initial = initialRoomLiveState(snapshotWithMatch({ access: "view" }));
    const state = reduceRoomLiveState(initial, {
      input: {
        delta: 1,
        intent: "step",
        matchId,
        mutationId: "0190f000-0000-7000-8000-000000000099",
        observedScore: 0,
        player: "A",
        roomCode: accessCode,
        score: 1,
        setIndex: 0,
      },
      type: "local-detailed-score-changed",
    });

    assert.equal(state, initial);
  });

  test("conflict rejection permits the successful retry authoritative snapshot", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    let state = receive(
      initialRoomLiveState(initialSnapshot()),
      provisional(mutationId, {
        kind: "room.score-mode-updated",
        scoreMode: "winner_only",
      }),
    );
    state = receive(state, rejected(mutationId, "conflict"));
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

  test("canonical polling snapshots clear missed non-match projections at the same revision", () => {
    const scoreMutationId = "0190f000-0000-7000-8000-000000000099";
    const memberMutationId = "0190f000-0000-7000-8000-000000000100";
    const initial = initialRoomLiveState(initialSnapshot());
    const pending = receive(
      receive(
        initial,
        provisional(scoreMutationId, {
          kind: "room.score-mode-updated",
          scoreMode: "winner_only",
        }),
      ),
      provisional(memberMutationId, {
        kind: "member.added",
        member: memberB,
      }),
    );

    const sameRevisionCanonical = reduceRoomLiveState(pending, {
      snapshot: {
        ...initialSnapshot(),
        room: {
          ...initialSnapshot().room,
          name: "Canonical R",
          scoreMode: "detailed",
        },
        members: [memberA],
      },
      type: "snapshot-replaced",
    });

    assert.equal(sameRevisionCanonical.pendingMutations.size, 0);
    assert.equal(sameRevisionCanonical.snapshot.room.name, "Canonical R");
    assert.equal(sameRevisionCanonical.snapshot.room.scoreMode, "detailed");
    assert.deepEqual(sameRevisionCanonical.snapshot.members, [memberA]);

    let advanced = receive(
      receive(
        initial,
        provisional(scoreMutationId, {
          kind: "room.score-mode-updated",
          scoreMode: "winner_only",
        }),
      ),
      authoritative(
        "0190f000-0000-7000-8000-000000000101",
        canonicalSnapshot({ name: "Canonical R+1", scoreMode: "detailed" }),
      ),
    );
    advanced = reduceRoomLiveState(advanced, {
      snapshot: {
        ...initialSnapshot(),
        revision: 2,
        room: {
          ...initialSnapshot().room,
          name: "Canonical DB R+1",
          scoreMode: "detailed",
        },
        members: [memberA],
      },
      type: "snapshot-replaced",
    });

    assert.equal(advanced.pendingMutations.size, 0);
    assert.equal(advanced.snapshot.room.name, "Canonical DB R+1");
    assert.equal(advanced.snapshot.room.scoreMode, "detailed");
    assert.deepEqual(advanced.snapshot.members, [memberA]);
  });

  test("stale and unrelated polling snapshots preserve optimistic state", () => {
    const pending = receive(
      initialRoomLiveState(initialSnapshot()),
      provisional("0190f000-0000-7000-8000-000000000099", {
        kind: "member.added",
        member: memberB,
      }),
    );
    const staleRevision = reduceRoomLiveState(pending, {
      snapshot: { ...initialSnapshot(), revision: 0, members: [] },
      type: "snapshot-replaced",
    });
    const unrelated = reduceRoomLiveState(pending, {
      snapshot: {
        ...initialSnapshot(),
        revision: 3,
        room: {
          ...initialSnapshot().room,
          realtimeKey: "0190f000-0000-7000-8000-000000000099",
        },
      },
      type: "snapshot-replaced",
    });

    assert.equal(staleRevision, pending);
    assert.equal(unrelated, pending);
    assert.equal(pending.pendingMutations.size, 1);
    assert.deepEqual(pending.snapshot.members, [memberA, memberB]);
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

  test("Zustand room store records realtime connection states", () => {
    const store = createRoomLiveStore(initialSnapshot());
    assert.equal(store.getState().realtimeConnectionState, "connecting");
    store.getState().receiveConnectionState("retrying");
    assert.equal(store.getState().realtimeConnectionState, "retrying");
  });
});
