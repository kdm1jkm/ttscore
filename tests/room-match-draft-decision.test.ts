import assert from "node:assert/strict";
import test from "node:test";
import {
  matchDraftDecisionStatus,
  matchDraftPersistenceDecision,
  matchDraftRoomRefreshNeeded,
} from "../src/server/room-match-draft-decision.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

test("match draft persistence decision separates clear, draft, and final saves", () => {
  const scoringRule = scoringRuleForFormat("FT2");

  assert.deepEqual(
    matchDraftPersistenceDecision({
      matchFormat: "FT2",
      scoringRule,
      sets: [
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 0 },
        { playerAScore: 0, playerBScore: 0 },
      ],
    }),
    { kind: "clear" },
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

test("match draft decision status maps visible non-final statuses", () => {
  assert.equal(matchDraftDecisionStatus("draft"), "in_progress");
  assert.equal(matchDraftDecisionStatus("clear"), "scheduled");
  assert.equal(matchDraftDecisionStatus("final"), null);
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
