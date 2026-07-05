import assert from "node:assert/strict";
import test from "node:test";
import {
  applyDraftScoreChange,
  sanitizeDraftSets,
} from "../src/server/room-scoring.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

test("draft set sanitizing tolerates malformed server action payloads", () => {
  assert.deepEqual(
    sanitizeDraftSets(
      [null, "bad", { playerAScore: 200, playerBScore: -5 }],
      scoringRuleForFormat("FT2"),
    ),
    [
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 99, playerBScore: 0 },
    ],
  );
});

test("draft score changes extend sets and clamp scores", () => {
  assert.deepEqual(
    applyDraftScoreChange(
      [{ playerAScore: 10, playerBScore: 8 }],
      { delta: 3, player: "A", setIndex: 2 },
      scoringRuleForFormat("FT2"),
    ),
    [
      { playerAScore: 10, playerBScore: 8 },
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 3, playerBScore: 0 },
    ],
  );

  assert.deepEqual(
    applyDraftScoreChange(
      [{ playerAScore: 10, playerBScore: 8 }],
      { player: "B", score: 120, setIndex: 0 },
      scoringRuleForFormat("FT2"),
    ),
    [{ playerAScore: 10, playerBScore: 99 }],
  );
});
