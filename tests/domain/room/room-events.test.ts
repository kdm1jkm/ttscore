import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  parseRoomRealtimeChange,
  parseRoomRealtimeEvent,
  parseRoomRealtimeLiveEvent,
  type RoomRealtimeChange,
} from "../../../src/domain/room-events.ts";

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

const changes: RoomRealtimeChange[] = [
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
  test("all ten room change kinds accept only the typed delta", () => {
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
});
