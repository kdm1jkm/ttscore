import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scoringRuleForFormat } from "../../../src/domain/match/rules.ts";
import {
  matchDraftPersistenceDecision,
  matchDraftRoomRefreshNeeded,
} from "../../../src/domain/room/match-draft-decision.ts";

describe("domain / match / room match draft decision", () => {
  test("match draft persistence decision separates clear, draft, and final saves", () => {
    const scoringRule = scoringRuleForFormat("FT2");

    assert.deepEqual(
      matchDraftPersistenceDecision({
        matchFormat: "FT2",
        scoringRule,
        sets: [{}, {}, {}],
      }),
      { kind: "clear" },
    );
    assert.deepEqual(
      matchDraftPersistenceDecision({
        matchFormat: "FT2",
        scoringRule,
        sets: [{ playerAScore: 0 }],
      }),
      { kind: "draft" },
    );
    assert.deepEqual(
      matchDraftPersistenceDecision({
        matchFormat: "FT2",
        scoringRule,
        sets: [{ playerAScore: 11 }],
      }),
      { kind: "draft" },
    );
    assert.deepEqual(
      matchDraftPersistenceDecision({
        matchFormat: "FT2",
        scoringRule,
        sets: [{ playerAScore: 6, playerBScore: 4 }],
      }),
      { kind: "draft" },
    );
    assert.deepEqual(
      matchDraftPersistenceDecision({
        matchFormat: "FT2",
        scoringRule,
        sets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
        ],
      }),
      {
        finalSets: [
          { playerAScore: 11, playerBScore: 7 },
          { playerAScore: 11, playerBScore: 8 },
        ],
        kind: "final",
      },
    );
  });

  test("match draft refreshes the room only when the visible match status changes", () => {
    assert.equal(
      matchDraftRoomRefreshNeeded({
        currentStatus: "scheduled",
        decisionKind: "draft",
      }),
      true,
    );
    assert.equal(
      matchDraftRoomRefreshNeeded({
        currentStatus: "in_progress",
        decisionKind: "draft",
      }),
      false,
    );
    assert.equal(
      matchDraftRoomRefreshNeeded({
        currentStatus: "in_progress",
        decisionKind: "clear",
      }),
      true,
    );
    assert.equal(
      matchDraftRoomRefreshNeeded({
        currentStatus: "scheduled",
        decisionKind: "clear",
      }),
      false,
    );
    assert.equal(
      matchDraftRoomRefreshNeeded({
        currentStatus: "completed",
        decisionKind: "final",
      }),
      false,
    );
  });
});
