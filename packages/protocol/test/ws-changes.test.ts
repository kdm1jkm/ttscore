import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { RoomChange } from "@ttscore/domain/room/changes";
import type { RoomCommand } from "@ttscore/domain/room/commands";
import type { RoomDocument } from "@ttscore/domain/room/document";
import { type RoomChangeMessage, roomChangeSchema } from "../src/ws/changes.ts";
import type { RoomCommandMessage } from "../src/ws/client.ts";
import { apply, context, setupRoom } from "./fixtures.ts";

// 프로토콜 타입과 domain 타입이 서로 대입 가능한지 컴파일 시점에 확인한다.
const changeToDomain = (change: RoomChangeMessage): RoomChange => change;
const changeFromDomain = (change: RoomChange): RoomChangeMessage => change;
const commandToDomain = (command: RoomCommandMessage): RoomCommand => command;
const commandFromDomain = (command: RoomCommand): RoomCommandMessage => command;
void [changeToDomain, changeFromDomain, commandToDomain, commandFromDomain];

describe("protocol / ws / changes", () => {
  test("every change produced by domain commands parses strictly", () => {
    const ctx = context();
    let document: RoomDocument = setupRoom("single_elimination");
    const changes: RoomChange[] = [];
    const commands: Array<(current: RoomDocument) => RoomCommand> = [
      () => ({ type: "member.add", displayName: "가" }),
      () => ({ type: "member.add", displayName: "나" }),
      () => ({ type: "member.add", displayName: "다" }),
      (current) => ({ type: "member.remove", memberId: current.members[2].id }),
      (current) => ({
        type: "member.move",
        memberId: current.members[1].id,
        direction: "up",
      }),
      (current) => ({
        type: "member.skill",
        memberId: current.members[0].id,
        skillLevel: 4,
      }),
      () => ({
        type: "room.match-format",
        matchFormat: "FT1",
        pointRule: { targetPoints: 7, winBy: 2 },
      }),
      () => ({
        type: "room.handicap",
        handicap: { enabled: true, formula: "1+1", maxHandicap: 3 },
      }),
      () => ({ type: "room.score-mode", scoreMode: "winner_only" }),
      () => ({ type: "room.score-mode", scoreMode: "detailed" }),
      () => ({ type: "schedule.generate" }),
      (current) => ({
        type: "set.commit",
        matchId: current.matches[0].id,
        sets: [{ playerAScore: 7, playerBScore: 1 }],
        activeSetIndex: 0,
      }),
    ];
    for (const next of commands) {
      const result = apply(document, next(document), ctx);
      changes.push(...result.changes);
      document = result.doc;
    }
    const kinds = new Set(changes.map((change) => change.kind));
    assert.ok(kinds.has("schedule.generated"));
    assert.ok(kinds.has("match.updated") || kinds.has("bracket.advanced"));
    for (const change of changes) {
      assert.deepEqual(roomChangeSchema.parse(change), change);
    }
    assert.deepEqual(
      roomChangeSchema.parse({ kind: "room.completed", phase: "completed" }),
      { kind: "room.completed", phase: "completed" },
    );
  });

  test("legacy and malformed changes are rejected", () => {
    for (const invalid of [
      { kind: "score.changed", operation: {} },
      { kind: "room.completed", phase: "completed", extra: true },
      { kind: "member.removed", memberId: "not-a-uuid" },
      { kind: "schedule.generated", matches: [], phase: "league" },
    ]) {
      assert.equal(roomChangeSchema.safeParse(invalid).success, false);
    }
  });
});
