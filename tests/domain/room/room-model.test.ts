import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  isScoringRule,
  scoringRuleForFormat,
} from "../../../src/domain/match/rules.ts";
import {
  isParticipantSetupClosedForChanges,
  isParticipantSetupLocked,
  isRoomClosedForChanges,
  parseScoringRule,
  roomCreateValues,
  roomSettingsUpdate,
} from "../../../src/domain/room/model.ts";
import type { RoomRow } from "../../../src/domain/room/types.ts";

describe("domain / room / room model", () => {
  test("room create values normalize name and scoring rule", () => {
    const date = new Date(2026, 6, 6, 12, 34);
    const scoringRule = scoringRuleForFormat("FT1");
    const actual = roomCreateValues({
      date,
      matchFormat: "FT1",
      name: "  ",
      scoringRule,
    });

    assert.equal(actual.matchFormat, "FT1");
    assert.equal(actual.name, "시합: 07/06 12:34");
    assert.deepEqual(JSON.parse(actual.scoringRuleJson), scoringRule);
    assert.equal(actual.detailedScoreEnabled, 1);
    assert.equal(
      roomCreateValues({
        date,
        matchFormat: "FT1",
        name: "  클럽전  ",
        scoringRule,
      }).name,
      "클럽전",
    );
  });

  test("room create values omit disabled handicap details", () => {
    const actual = roomCreateValues({
      handicap: { enabled: false },
      matchFormat: "FT2",
      name: "League",
      scoringRule: scoringRuleForFormat("FT2"),
    });

    assert.equal(actual.handicapEnabled, 0);
    assert.equal("handicapFormula" in actual, false);
    assert.equal("maxHandicap" in actual, false);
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
    const updated = roomSettingsUpdate({
      canChangeMatchSetup: true,
      current,
      next,
    });
    assert.equal(updated.matchFormat, "FT3");
    assert.deepEqual(
      JSON.parse(updated.scoringRuleJson),
      scoringRuleForFormat("FT3"),
    );
  });

  test("match format changes omit handicap settings", () => {
    const current = {
      handicap_enabled: 1 as const,
      handicap_formula: "2+1" as const,
      match_format: "FT1" as const,
      max_handicap: 8,
      scoring_rule_json: JSON.stringify(scoringRuleForFormat("FT1")),
    };
    const updated = roomSettingsUpdate({
      canChangeMatchSetup: true,
      current,
      next: {
        matchFormat: "FT3",
        scoringRule: scoringRuleForFormat("FT3"),
      },
    });

    assert.equal(updated.matchFormat, "FT3");
    assert.equal("handicapEnabled" in updated, false);
    assert.equal("handicapFormula" in updated, false);
    assert.equal("maxHandicap" in updated, false);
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
});
