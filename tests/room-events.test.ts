import assert from "node:assert/strict";
import test from "node:test";
import {
  parseRoomRealtimeChange,
  parseRoomRealtimeEvent,
  type RoomRealtimeChange,
} from "../src/domain/room-events.ts";

const memberA = {
  id: "0190f000-0000-7000-8000-000000000001",
  displayName: "Alpha",
  skillLevel: 10,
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
  playerAMemberId: memberA.id,
  playerBMemberId: memberB.id,
  status: "scheduled" as const,
  sets: [],
  draft: null,
};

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
    scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 5 },
  },
  {
    kind: "room.handicap-updated",
    enabled: true,
    formula: "2+1",
    maxHandicap: 7,
  },
  { kind: "room.detailed-score-updated", detailedScoreEnabled: false },
  { kind: "schedule.generated", matches: [match], phase: "league" },
  { kind: "match.updated", match },
  { kind: "room.completed", phase: "completed" },
];

test("all ten room change kinds accept only the typed delta", () => {
  for (const change of changes) {
    assert.deepEqual(parseRoomRealtimeChange(change), change);
    assert.deepEqual(
      parseRoomRealtimeEvent({
        roomCode: "A".repeat(22),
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
      roomCode: "A".repeat(22),
      revision: 2,
      change: changes[0],
    }),
    {
      roomCode: "A".repeat(22),
      revision: 2,
      change: changes[0],
    },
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
