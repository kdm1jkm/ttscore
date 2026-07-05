import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeDraftSets } from "../src/server/room-scoring.ts";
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
