import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isScoringRule } from "../../src/match/rules.ts";
import {
  defaultRoomName,
  isParticipantSetupClosedForChanges,
  isParticipantSetupLocked,
  isRoomClosedForChanges,
  roomNameOrDefault,
  roomStatus,
} from "../../src/room/model.ts";

describe("domain / room / room model", () => {
  test("default room name uses the local date and time", () => {
    const date = new Date(2026, 6, 6, 12, 34);
    assert.equal(defaultRoomName(date), "시합: 07/06 12:34");
    assert.equal(roomNameOrDefault("  ", date), "시합: 07/06 12:34");
    assert.equal(roomNameOrDefault("  클럽전  ", date), "클럽전");
  });

  test("room status follows the room phase", () => {
    assert.equal(roomStatus({ phase: "setup" }), "setup");
    assert.equal(roomStatus({ phase: "league" }), "running");
    assert.equal(roomStatus({ phase: "completed" }), "completed");
  });

  test("scoring rule shape requires positive integer odd best-of rules", () => {
    assert.equal(
      isScoringRule({ bestOfSets: 3, targetPoints: 11, winBy: 2 }),
      true,
    );
    assert.equal(
      isScoringRule({ bestOfSets: 4, targetPoints: 11, winBy: 2 }),
      false,
    );
    assert.equal(
      isScoringRule({ bestOfSets: 3, targetPoints: 0, winBy: 2 }),
      false,
    );
    assert.equal(isScoringRule(null), false);
  });

  test("participant setup locks after room starts or matches exist", () => {
    assert.equal(
      isParticipantSetupLocked({
        hasMatches: false,
        room: { phase: "setup" },
      }),
      false,
    );
    assert.equal(
      isParticipantSetupLocked({
        hasMatches: true,
        room: { phase: "setup" },
      }),
      true,
    );
    assert.equal(
      isParticipantSetupLocked({
        hasMatches: false,
        room: { phase: "league" },
      }),
      true,
    );
  });

  test("participant setup changes close when either known room state is locked", () => {
    assert.equal(
      isParticipantSetupClosedForChanges({
        hasMatches: false,
        room: { phase: "setup" },
      }),
      false,
    );
    assert.equal(
      isParticipantSetupClosedForChanges({
        hasMatches: true,
        room: { phase: "setup" },
      }),
      true,
    );
    assert.equal(
      isParticipantSetupClosedForChanges({
        current: { phase: "league" },
        hasMatches: false,
        room: { phase: "setup" },
      }),
      true,
    );
  });

  test("room changes close when either known room state is completed", () => {
    assert.equal(isRoomClosedForChanges({ phase: "setup" }), false);
    assert.equal(
      isRoomClosedForChanges({ phase: "completed" }, { phase: "setup" }),
      true,
    );
    assert.equal(
      isRoomClosedForChanges({ phase: "league" }, { phase: "completed" }),
      true,
    );
  });
});
