import assert from "node:assert/strict";
import test from "node:test";
import {
  isParticipantSetupClosedForChanges,
  isParticipantSetupLocked,
  isRoomClosedForChanges,
  parseScoringRule,
  roomCreateValues,
  roomNameOrDefault,
  roomSettingsUpdate,
} from "../src/server/room-model.ts";
import type { RoomRow } from "../src/server/room-types.ts";
import {
  isScoringRule,
  scoringRuleForFormat,
} from "../src/server/tournament.ts";

test("room name falls back to timestamp default when blank", () => {
  const date = new Date("2026-07-06T12:34:00+09:00");

  assert.equal(roomNameOrDefault("  ", date), "시합: 07/06 12:34");
  assert.equal(roomNameOrDefault("  클럽전  ", date), "클럽전");
});

test("room create values normalize name and scoring rule", () => {
  const date = new Date("2026-07-06T12:34:00+09:00");
  const scoringRule = scoringRuleForFormat("FT1");

  assert.deepEqual(
    roomCreateValues({
      date,
      matchFormat: "FT1",
      name: "  ",
      scoringRule,
    }),
    {
      matchFormat: "FT1",
      name: "시합: 07/06 12:34",
      scoringRuleJson: JSON.stringify(scoringRule),
    },
  );
});

test("room settings update keeps match setup after schedule exists", () => {
  const current = {
    match_format: "FT2" as const,
    scoring_rule_json: JSON.stringify(scoringRuleForFormat("FT2")),
  };
  const next = {
    matchFormat: "FT3" as const,
    scoringRule: scoringRuleForFormat("FT3"),
  };

  assert.deepEqual(
    roomSettingsUpdate({
      canChangeMatchSetup: false,
      current,
      next,
    }),
    {
      matchFormat: "FT2",
      scoringRuleJson: current.scoring_rule_json,
    },
  );
  assert.deepEqual(
    roomSettingsUpdate({
      canChangeMatchSetup: true,
      current,
      next,
    }),
    {
      matchFormat: "FT3",
      scoringRuleJson: JSON.stringify(scoringRuleForFormat("FT3")),
    },
  );
});

test("persisted scoring rule parsing accepts only complete odd best-of rules", () => {
  const room = (scoring_rule_json: string): RoomRow => ({
    code: "AZ8vV1mMfjmL9aISA9rCOQ",
    id: new Uint8Array(16),
    match_format: "FT1",
    name: "room",
    phase: "setup",
    scoring_rule_json,
  });

  assert.deepEqual(
    parseScoringRule(
      room(JSON.stringify({ bestOfSets: 3, targetPoints: 11, winBy: 2 })),
    ),
    { bestOfSets: 3, targetPoints: 11, winBy: 2 },
  );
  assert.deepEqual(
    parseScoringRule(
      room(JSON.stringify({ bestOfSets: 4, targetPoints: 11, winBy: 2 })),
    ),
    scoringRuleForFormat("FT1"),
  );
  assert.deepEqual(
    parseScoringRule(room("not-json")),
    scoringRuleForFormat("FT1"),
  );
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
