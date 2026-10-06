import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyRoomRealtimeChange,
  initialRoomLiveState,
  type RoomLiveState,
  reduceRoomLiveState,
} from "../../../src/app/r/[roomCode]/_live/room-live-model.ts";
import { createRoomLiveStore } from "../../../src/app/r/[roomCode]/_live/room-live-store.ts";
import { displaySideScoreChangeFromSnapshot } from "../../../src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts";
import type {
  RoomRealtimeChange,
  RoomRealtimeLiveEvent,
  RoomRealtimeSnapshot,
} from "../../../src/domain/room/events.ts";
import { parseRoomRealtimeSnapshot } from "../../../src/domain/room/events.ts";
import {
  createScoreState,
  type ScoreOperation,
} from "../../../src/domain/room/score-crdt.ts";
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
    scoreState: createScoreState([]),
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
    scoreState: createScoreState([]),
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
      scheduleKind: "round_robin",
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
    scoreState: createScoreState([
      {
        id: matchId,
        sets: [{ playerAScore: 0, playerBScore: 0 }],
        startingScores: { playerAScore: 0, playerBScore: 0 },
      },
    ]),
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

function receive(state: RoomLiveState, event: RoomRealtimeLiveEvent) {
  return reduceRoomLiveState(state, { event, type: "event-received" });
}
function operation(id: string, delta = 1): ScoreOperation {
  return {
    id,
    matchId,
    generation: matchId,
    changes: [{ setIndex: 0, player: "A", delta }],
  };
}
function scoredSnapshot(): RoomSnapshot {
  const snapshot = snapshotWithMatch();
  const sets = [
    { playerAScore: 5, playerBScore: 3, initialServer: "B" as const },
  ];
  return {
    ...snapshot,
    scoreState: createScoreState([{ id: matchId, sets }]),
    matches: [
      {
        ...snapshot.matches[0],
        status: "in_progress",
        draft: {
          roomCode: accessCode,
          matchId,
          activeSetIndex: 0,
          sets,
          updatedAt: 1,
        },
      },
    ],
  };
}
function localScore(state: RoomLiveState, score: ScoreOperation) {
  return reduceRoomLiveState(state, {
    type: "local-detailed-score-changed",
    input: { ...score, roomCode: accessCode },
  });
}
function approvedSnapshot(operations: ScoreOperation[], revision: number) {
  let snapshot = scoredSnapshot();
  for (const operation of operations) {
    const changed = applyRoomRealtimeChange(snapshot, {
      kind: "score.changed",
      operation,
    });
    assert.ok(changed);
    snapshot = changed;
  }
  return parseRoomRealtimeSnapshot({
    revision,
    scoreState: snapshot.scoreState,
    room: { ...canonicalSnapshot({ phase: "league" }).room },
    members: snapshot.members,
    matches: snapshot.matches.map((match) => ({
      ...match,
      draft: match.draft ? { ...match.draft, roomCode: realtimeKey } : null,
    })),
    standings: snapshot.standings,
  });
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
        input: { ...operation(mutationId), roomCode: accessCode },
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

  test("newer canonical approval preserves independent local pending for the same match", () => {
    const local = operation("0190f000-0000-7000-8000-000000000099");
    const remote = operation("0190f000-0000-7000-8000-000000000100");
    let state = localScore(initialRoomLiveState(scoredSnapshot()), local);
    state = receive(
      state,
      authoritative(remote.id, approvedSnapshot([remote], 2)),
    );
    assert.equal(state.pendingMutations.has(local.id), true);
    assert.equal(
      state.authoritativeSnapshot.scoreState.operations[local.id],
      undefined,
    );
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 7);
    state = receive(
      state,
      authoritative(local.id, approvedSnapshot([local, remote], 3)),
    );
    assert.equal(state.pendingMutations.size, 0);
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 7);
  });

  test("local detailed score optimistic rollback removes pending draft", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    const pending = reduceRoomLiveState(
      initialRoomLiveState(snapshotWithMatch()),
      {
        input: { ...operation(mutationId), roomCode: accessCode },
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
        ...operation("0190f000-0000-7000-8000-000000000099"),
        roomCode: accessCode,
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
    assert.equal(state, current);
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
  test("batch provisional plus echo and canonical approval apply once", () => {
    const batch = {
      ...operation("0190f000-0000-7000-8000-000000000099", 5),
      changes: [
        { setIndex: 0, player: "A" as const, delta: 5 },
        { setIndex: 0, player: "B" as const, delta: 1 },
      ],
    };
    let state = localScore(initialRoomLiveState(scoredSnapshot()), batch);
    state = receive(
      state,
      provisional(batch.id, { kind: "score.changed", operation: batch }),
    );
    assert.equal(state.pendingMutations.size, 1);
    assert.deepEqual(state.snapshot.matches[0].draft?.sets[0], {
      initialServer: "B",
      playerAScore: 10,
      playerBScore: 4,
    });
    state = receive(
      state,
      authoritative(batch.id, approvedSnapshot([batch], 2)),
    );
    assert.equal(state.pendingMutations.size, 0);
    assert.equal(state.localScoreOperationIds.size, 0);
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 10);
  });

  test("conflict keeps local pending, final rejection removes only its operation", () => {
    const first = operation("0190f000-0000-7000-8000-000000000099");
    const second = operation("0190f000-0000-7000-8000-000000000100");
    let state = localScore(
      localScore(initialRoomLiveState(scoredSnapshot()), first),
      second,
    );
    const pending = state;
    state = receive(state, rejected(first.id, "conflict"));
    assert.equal(state, pending);
    state = receive(state, rejected(first.id, "storage-failed"));
    assert.equal(state.pendingMutations.has(first.id), false);
    assert.equal(state.pendingMutations.has(second.id), true);
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 6);
  });

  test("DB refresh preserves unapproved local IDs and drops unproven remote tentative", () => {
    const local = operation("0190f000-0000-7000-8000-000000000099");
    const remote = operation("0190f000-0000-7000-8000-000000000100");
    let state = localScore(initialRoomLiveState(scoredSnapshot()), local);
    state = receive(
      state,
      provisional(remote.id, { kind: "score.changed", operation: remote }),
    );
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 7);
    state = reduceRoomLiveState(state, {
      type: "snapshot-replaced",
      snapshot: { ...scoredSnapshot(), revision: 2 },
    });
    assert.equal(state.pendingMutations.has(local.id), true);
    assert.equal(state.pendingMutations.has(remote.id), false);
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 6);
    const approved = applyRoomRealtimeChange(scoredSnapshot(), {
      kind: "score.changed",
      operation: local,
    });
    assert.ok(approved);
    state = reduceRoomLiveState(state, {
      type: "snapshot-replaced",
      snapshot: { ...approved, revision: 3 },
    });
    assert.equal(state.pendingMutations.size, 0);
    assert.equal(
      state.authoritativeSnapshot.scoreState.operations[local.id]?.id,
      local.id,
    );
    assert.equal(state.snapshot.matches[0].draft?.sets[0].playerAScore, 6);
  });

  test("generation change and deleted match discard stale pending; old responses cannot regress", () => {
    const local = operation("0190f000-0000-7000-8000-000000000099");
    const pending = localScore(initialRoomLiveState(scoredSnapshot()), local);
    const nextGeneration = {
      ...scoredSnapshot(),
      revision: 3,
      scoreState: {
        ...scoredSnapshot().scoreState,
        matches: {
          [matchId]: {
            generation: "0190f000-0000-7000-8000-000000000101",
            sets: [],
          },
        },
      },
    };
    let state = reduceRoomLiveState(pending, {
      type: "snapshot-replaced",
      snapshot: nextGeneration,
    });
    assert.equal(state.pendingMutations.size, 0);
    const current = state;
    state = receive(
      state,
      authoritative(local.id, approvedSnapshot([local], 2)),
    );
    assert.equal(state, current);
    assert.equal(
      reduceRoomLiveState(state, {
        type: "snapshot-replaced",
        snapshot: scoredSnapshot(),
      }),
      current,
    );
    state = reduceRoomLiveState(pending, {
      type: "snapshot-replaced",
      snapshot: { ...scoredSnapshot(), matches: [], revision: 3 },
    });
    assert.equal(state.pendingMutations.size, 0);
  });

  test("store canonical response shares approval path and keeps the highest revision", () => {
    const local = operation("0190f000-0000-7000-8000-000000000099");
    const remote = operation("0190f000-0000-7000-8000-000000000100");
    const store = createRoomLiveStore(scoredSnapshot());
    store
      .getState()
      .receiveLocalDetailedScoreChange({ ...local, roomCode: accessCode });
    store
      .getState()
      .receiveCanonicalSnapshot(approvedSnapshot([remote], 3), remote.id);
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
      7,
    );
    store
      .getState()
      .receiveCanonicalSnapshot(approvedSnapshot([local], 2), local.id);
    assert.equal(store.getState().revision, 3);
    assert.equal(store.getState().pendingMutations.has(local.id), true);
    store
      .getState()
      .receiveCanonicalSnapshot(approvedSnapshot([remote, local], 4), local.id);
    assert.equal(store.getState().pendingMutations.size, 0);
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
      7,
    );
  });

  test("rapid score entry fixes correction against the latest pending local projection", () => {
    const store = createRoomLiveStore(scoredSnapshot());
    const step = displaySideScoreChangeFromSnapshot(store.getState().snapshot, {
      id: "0190f000-0000-7000-8000-000000000099",
      matchId,
      activeSetIndex: 0,
      side: "right",
      swapped: true,
      delta: 1,
    });
    assert.ok(step);
    store.getState().receiveLocalDetailedScoreChange(step);
    const correction = displaySideScoreChangeFromSnapshot(
      store.getState().snapshot,
      {
        id: "0190f000-0000-7000-8000-000000000100",
        matchId,
        activeSetIndex: 0,
        side: "right",
        swapped: true,
        score: 10,
      },
    );
    assert.ok(correction);
    assert.deepEqual(correction.changes, [
      { setIndex: 0, player: "A", delta: 4 },
    ]);
    store.getState().receiveLocalDetailedScoreChange(correction);
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
      10,
    );
    store
      .getState()
      .receiveCanonicalSnapshot(
        approvedSnapshot([step, correction], 2),
        correction.id,
      );
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
      10,
    );
    assert.equal(store.getState().pendingMutations.size, 0);
  });

  test("clear fixes negative local delta and keeps an explicit zero after approval", () => {
    const store = createRoomLiveStore(scoredSnapshot());
    const clear = displaySideScoreChangeFromSnapshot(
      store.getState().snapshot,
      {
        id: "0190f000-0000-7000-8000-000000000099",
        matchId,
        activeSetIndex: 0,
        side: "left",
        swapped: false,
        score: null,
      },
    );
    assert.ok(clear);
    assert.equal(clear.changes[0].delta, -5);
    store.getState().receiveLocalDetailedScoreChange(clear);
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
      0,
    );
    store
      .getState()
      .receiveCanonicalSnapshot(approvedSnapshot([clear], 2), clear.id);
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].playerAScore,
      0,
    );
    assert.equal(
      store.getState().snapshot.matches[0].draft?.sets[0].initialServer,
      "B",
    );
  });

  test("serve provisional preserves score operation projection instead of overwriting cells", () => {
    const local = operation("0190f000-0000-7000-8000-000000000099");
    let state = localScore(initialRoomLiveState(scoredSnapshot()), local);
    state = receive(
      state,
      provisional("0190f000-0000-7000-8000-000000000100", {
        kind: "match.updated",
        match: {
          id: matchId,
          roundIndex: 1,
          sequenceIndex: 1,
          playerA: {
            memberId: memberA.id,
            displayName: memberA.displayName,
            skillLevel: memberA.skillLevel,
          },
          playerB: {
            memberId: memberB.id,
            displayName: memberB.displayName,
            skillLevel: memberB.skillLevel,
          },
          status: "in_progress",
          draft: {
            activeSetIndex: 0,
            updatedAt: "2026-10-05T00:00:00.000Z",
            sets: [{ playerAScore: 90, playerBScore: 80, initialServer: "A" }],
          },
        },
      }),
    );
    assert.deepEqual(state.snapshot.matches[0].draft?.sets[0], {
      playerAScore: 6,
      playerBScore: 3,
      initialServer: "A",
    });
    assert.equal(state.pendingMutations.has(local.id), true);
    const correction = displaySideScoreChangeFromSnapshot(state.snapshot, {
      id: "0190f000-0000-7000-8000-000000000101",
      matchId,
      activeSetIndex: 0,
      side: "left",
      swapped: false,
      score: 10,
    });
    assert.equal(correction?.changes[0].delta, 4);
  });
});
