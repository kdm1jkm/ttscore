import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  parseRoomRealtimeChange,
  parseRoomRealtimeEvent,
  parseRoomRealtimeLiveEvent,
  type RoomRealtimeChange,
} from "../../../src/domain/room/events.ts";
import {
  applyScoreOperation,
  createScoreState,
} from "../../../src/domain/room/score-crdt.ts";

const memberA = {
  id: "0190f000-0000-7000-8000-000000000001",
  displayName: "Alpha",
  skillLevel: 10,
  affiliation: "North",
};
const memberB = {
  id: "0190f000-0000-7000-8000-000000000002",
  displayName: "Beta",
  skillLevel: 8,
};
const match = {
  id: "0190f000-0000-7000-8000-000000000003",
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
  status: "scheduled" as const,
};
const realtimeKey = "0190f000-0000-7000-8000-000000000010";

const operation = {
  id: "0190f000-0000-7000-8000-000000000099",
  matchId: match.id,
  generation: match.id,
  changes: [
    { setIndex: 0, player: "A" as const, delta: 5 },
    { setIndex: 0, player: "B" as const, delta: 1 },
  ],
};
const changes: RoomRealtimeChange[] = [
  { kind: "score.changed", operation },
  { kind: "member.added", member: memberA },
  { kind: "member.removed", memberId: memberA.id },
  { kind: "members.reordered", memberIds: [memberB.id, memberA.id] },
  {
    kind: "member.skill-updated",
    memberId: memberA.id,
    skillLevel: 7,
  },
  {
    kind: "room.match-format-updated",
    matchFormat: "FT3",
    pointRule: { targetPoints: 11, winBy: 2 },
  },
  {
    kind: "room.handicap-updated",
    handicap: { enabled: true, formula: "2+1", maxHandicap: 7 },
  },
  { kind: "room.score-mode-updated", scoreMode: "winner_only" },
  { kind: "schedule.generated", matches: [match], phase: "league" },
  { kind: "match.updated", match },
  { kind: "room.completed", phase: "completed" },
];

const liveSnapshot = {
  revision: 3,
  scoreState: createScoreState([{ id: match.id, sets: [] }]),
  room: {
    code: realtimeKey,
    realtimeKey,
    name: "Friday League",
    matchFormat: "FT3" as const,
    phase: "league" as const,
    archived: true,
    scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
    handicap: { enabled: false } as const,
    scoreMode: "detailed" as const,
    scheduleKind: "round_robin" as const,
  },
  members: [memberA],
  matches: [
    {
      id: match.id,
      round_index: match.roundIndex,
      sequence_index: match.sequenceIndex,
      player_a_member_id: memberA.id,
      player_b_member_id: memberB.id,
      player_a_name: memberA.displayName,
      player_b_name: memberB.displayName,
      status: "scheduled" as const,
      sets: [],
      draft: null,
    },
  ],
  standings: [],
};

describe("domain / room / room events", () => {
  test("all room change kinds accept only their typed payload", () => {
    for (const change of changes) {
      assert.deepEqual(parseRoomRealtimeChange(change), change);
      assert.deepEqual(
        parseRoomRealtimeEvent({
          roomCode: realtimeKey,
          revision: 2,
          change,
        }).change,
        change,
      );
    }
  });

  test("known Database Broadcast transport metadata is removed", () => {
    assert.deepEqual(
      parseRoomRealtimeEvent({
        id: "0190f000-0000-4000-8000-000000000099",
        roomCode: realtimeKey,
        revision: 2,
        change: changes[0],
      }),
      {
        roomCode: realtimeKey,
        revision: 2,
        change: changes[0],
      },
    );
  });

  test("live events separate provisional deltas, authoritative snapshots, and rejection", () => {
    const mutationId = "0190f000-0000-7000-8000-000000000099";
    const provisional = parseRoomRealtimeLiveEvent({
      status: "provisional",
      mutationId,
      roomCode: realtimeKey,
      baseRevision: 2,
      change: changes[0],
    });
    const authoritative = parseRoomRealtimeLiveEvent({
      status: "authoritative",
      mutationId,
      roomCode: realtimeKey,
      revision: 3,
      snapshot: liveSnapshot,
    });
    const rejected = parseRoomRealtimeLiveEvent({
      status: "rejected",
      mutationId,
      roomCode: realtimeKey,
      baseRevision: 2,
      reason: "conflict",
    });

    assert.equal(provisional.status, "provisional");
    assert.equal(authoritative.status, "authoritative");
    assert.deepEqual(authoritative.snapshot, liveSnapshot);
    assert.equal(rejected.status, "rejected");
  });

  test("authoritative snapshots reject access-specific or secret fields", () => {
    assert.throws(() =>
      parseRoomRealtimeLiveEvent({
        status: "authoritative",
        mutationId: "0190f000-0000-7000-8000-000000000099",
        roomCode: realtimeKey,
        revision: 3,
        snapshot: {
          ...liveSnapshot,
          room: {
            ...liveSnapshot.room,
            access: "edit",
            shareUrl: "https://example.test/edit",
          },
        },
      }),
    );
    assert.throws(() =>
      parseRoomRealtimeLiveEvent({
        status: "authoritative",
        mutationId: "0190f000-0000-7000-8000-000000000099",
        roomCode: realtimeKey,
        revision: 3,
        snapshot: {
          ...liveSnapshot,
          secret: "must-not-leave-the-server",
        },
      }),
    );
  });

  test("room events reject invalid revisions, full documents, and secret fields", () => {
    assert.throws(() =>
      parseRoomRealtimeEvent({
        roomCode: "A".repeat(22),
        revision: 0,
        change: changes[0],
      }),
    );
    assert.throws(() =>
      parseRoomRealtimeChange({
        ...changes[0],
        room: { name: "full snapshot must not be broadcast" },
      }),
    );
    assert.throws(() =>
      parseRoomRealtimeChange({
        ...changes[0],
        secret: "must-not-leave-the-server",
      }),
    );
  });

  test("score events reject malformed operations and nested secret fields", () => {
    for (const changed of [
      { ...operation, id: "invalid" },
      { ...operation, generation: "invalid" },
      { ...operation, changes: [{ setIndex: 0, player: "A", delta: 0.5 }] },
      { ...operation, changes: [{ setIndex: 7, player: "A", delta: 1 }] },
      { ...operation, changes: [operation.changes[0], operation.changes[0]] },
      {
        ...operation,
        changes: [{ ...operation.changes[0], secret: "private" }],
      },
      { ...operation, accessCode: "private" },
    ])
      assert.throws(() =>
        parseRoomRealtimeChange({ kind: "score.changed", operation: changed }),
      );
  });

  test("canonical score approval carries baseline and durable IDs without private fields", () => {
    const baseline = createScoreState([
      { id: match.id, sets: [{ playerAScore: 5, playerBScore: 3 }] },
    ]);
    const snapshot = {
      ...liveSnapshot,
      scoreState: applyScoreOperation(baseline, operation),
      matches: [
        {
          ...liveSnapshot.matches[0],
          status: "in_progress",
          sets: [],
          draft: {
            roomCode: realtimeKey,
            matchId: match.id,
            activeSetIndex: 0,
            sets: [{ playerAScore: 10, playerBScore: 4 }],
            updatedAt: 1,
          },
        },
      ],
    };
    const event = parseRoomRealtimeLiveEvent({
      status: "authoritative",
      mutationId: operation.id,
      roomCode: realtimeKey,
      revision: 3,
      snapshot,
    });
    assert.equal(event.status, "authoritative");
    if (event.status !== "authoritative") return;
    assert.equal(
      event.snapshot.scoreState.operations[operation.id]?.changes[0].delta,
      5,
    );
    assert.equal(event.snapshot.matches[0].draft?.sets[0].playerAScore, 10);
    assert.throws(() =>
      parseRoomRealtimeLiveEvent({
        ...event,
        snapshot: {
          ...snapshot,
          scoreState: { ...snapshot.scoreState, jwt: "private" },
        },
      }),
    );
    const { scoreState: _scoreState, ...missing } = snapshot;
    assert.throws(() =>
      parseRoomRealtimeLiveEvent({ ...event, snapshot: missing }),
    );
  });
});
