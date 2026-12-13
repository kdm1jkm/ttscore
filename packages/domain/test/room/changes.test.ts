import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DomainError } from "../../src/errors.ts";
import {
  applyRoomChange,
  applyRoomChanges,
  roomChangeKinds,
} from "../../src/room/changes.ts";
import { scheduledRoom, setupRoom, uuid } from "./fixtures.ts";

describe("domain / room / changes", () => {
  test("there are exactly 11 durable change kinds", () => {
    assert.equal(roomChangeKinds.length, 11);
    assert.equal(new Set(roomChangeKinds).size, 11);
  });

  test("member changes edit the member list without mutating the input", () => {
    const document = setupRoom({ memberCount: 2 });
    const snapshot = structuredClone(document);
    const next = applyRoomChanges(document, [
      {
        kind: "member.added",
        member: { id: uuid(3), displayName: "선수3", skillLevel: 4 },
      },
      { kind: "members.reordered", memberIds: [uuid(3), uuid(1), uuid(2)] },
      { kind: "member.skill-updated", memberId: uuid(1), skillLevel: 2 },
      { kind: "member.removed", memberId: uuid(2) },
    ]);
    assert.deepEqual(document, snapshot);
    assert.deepEqual(
      next.members.map((member) => [member.id, member.skillLevel]),
      [
        [uuid(3), 4],
        [uuid(1), 2],
      ],
    );
  });

  test("room setting changes replace room fields", () => {
    const next = applyRoomChanges(setupRoom(), [
      {
        kind: "room.match-format-updated",
        matchFormat: "FT4",
        pointRule: { targetPoints: 21, winBy: 2 },
      },
      {
        kind: "room.handicap-updated",
        handicap: { enabled: true, formula: "2+1", maxHandicap: 3 },
      },
      { kind: "room.score-mode-updated", scoreMode: "winner_only" },
    ]);
    assert.equal(next.room.matchFormat, "FT4");
    assert.deepEqual(next.room.pointRule, { targetPoints: 21, winBy: 2 });
    assert.equal(next.room.handicap.enabled, true);
    assert.equal(next.room.scoreMode, "winner_only");
  });

  test("schedule, match and completion changes move the room through phases", () => {
    const { document } = scheduledRoom();
    const match = document.matches[0];
    assert.ok(match.status === "scheduled");
    const updated = applyRoomChange(document, {
      kind: "match.updated",
      match: {
        ...match,
        status: "completed",
        sets: [
          { playerAScore: 11, playerBScore: 1 },
          { playerAScore: 11, playerBScore: 2 },
        ],
      },
    });
    assert.equal(updated.matches[0].status, "completed");
    const completed = applyRoomChange(updated, {
      kind: "room.completed",
      phase: "completed",
    });
    assert.equal(completed.room.phase, "completed");
  });

  test("inconsistent changes are rejected", () => {
    const document = setupRoom({ memberCount: 2 });
    for (const change of [
      {
        kind: "member.added" as const,
        member: { id: uuid(1), displayName: "중복", skillLevel: 1 },
      },
      { kind: "members.reordered" as const, memberIds: [uuid(1)] },
      { kind: "member.removed" as const, memberId: uuid(9) },
      {
        kind: "match.updated" as const,
        match: {
          id: uuid(9),
          roundIndex: 1,
          sequenceIndex: 1,
          playerA: { memberId: uuid(1), displayName: "선수1", skillLevel: 8 },
          playerB: { memberId: uuid(2), displayName: "선수2", skillLevel: 8 },
          status: "scheduled" as const,
        },
      },
    ]) {
      assert.throws(() => applyRoomChange(document, change), DomainError);
    }
  });
});
