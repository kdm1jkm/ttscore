import assert from "node:assert/strict";
import test from "node:test";
import {
  createEmptySetDraft,
  matchInputDisplay,
} from "../src/app/r/[roomCode]/m/[matchIndex]/match-input-draft.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

const match = {
  player_a_name: "A",
  player_b_name: "B",
} as Parameters<typeof matchInputDisplay>[0]["match"];

test("match input display maps swapped sides and padded set cards", () => {
  assert.deepEqual(
    matchInputDisplay({
      currentSet: { playerAScore: 3, playerBScore: 7 },
      match,
      scoringRule: scoringRuleForFormat("FT2"),
      sets: [{ playerAScore: 3, playerBScore: 7 }],
      swapped: true,
    }),
    {
      leftName: "B",
      leftScore: 7,
      rightName: "A",
      rightScore: 3,
      setCards: [
        { index: 0, leftScore: 7, rightScore: 3 },
        { index: 1, leftScore: 0, rightScore: 0 },
        { index: 2, leftScore: 0, rightScore: 0 },
      ],
    },
  );
});

test("empty set draft uses a stable pending key", () => {
  assert.deepEqual(createEmptySetDraft(), {
    key: "pending-set",
    playerAScore: 0,
    playerBScore: 0,
  });
});
