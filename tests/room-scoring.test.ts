import assert from "node:assert/strict";
import test from "node:test";
import {
  activeDraftSetIndex,
  applyDraftScoreChange,
  applyDraftScoreChangeResult,
  draftSetsOrFallback,
  parseDraftSetsJson,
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

test("draft set JSON parsing rejects malformed or empty drafts", () => {
  assert.deepEqual(
    parseDraftSetsJson('[{"playerAScore":1,"playerBScore":2}]'),
    [{ playerAScore: 1, playerBScore: 2 }],
  );
  assert.equal(parseDraftSetsJson("[]"), null);
  assert.equal(parseDraftSetsJson("bad"), null);
});

test("draft sets prefer valid draft JSON before stored fallback sets", () => {
  const fallback = [{ playerAScore: 11, playerBScore: 7 }];

  assert.deepEqual(
    draftSetsOrFallback('[{"playerAScore":3,"playerBScore":4}]', fallback),
    [{ playerAScore: 3, playerBScore: 4 }],
  );
  assert.deepEqual(draftSetsOrFallback("bad", fallback), fallback);
  assert.deepEqual(draftSetsOrFallback(null, fallback), fallback);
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

test("draft score change result includes the next active set", () => {
  assert.deepEqual(
    applyDraftScoreChangeResult(
      [{ playerAScore: 10, playerBScore: 7 }],
      { delta: 1, player: "A", setIndex: 0 },
      scoringRuleForFormat("FT2"),
    ),
    {
      activeSetIndex: 1,
      sets: [{ playerAScore: 11, playerBScore: 7 }],
    },
  );
});

test("active draft set index stays inside the scoring rule range", () => {
  assert.equal(
    activeDraftSetIndex(
      [
        { playerAScore: 11, playerBScore: 7 },
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 11, playerBScore: 9 },
      ],
      scoringRuleForFormat("FT1"),
    ),
    0,
  );
});
