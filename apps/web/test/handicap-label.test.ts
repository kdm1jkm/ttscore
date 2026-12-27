import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatHandicapLabel } from "../app/features/room/_room/handicap-format.ts";
import { winnerOnlyMatchView } from "../app/features/room/m/[matchIndex]/winner-only-match-view.ts";

describe("web / handicap label", () => {
  test("formats positive handicap values as +N and omits zero or missing values", () => {
    assert.equal(formatHandicapLabel(undefined), null);
    assert.equal(formatHandicapLabel(0), null);
    assert.equal(formatHandicapLabel(-1), null);
    assert.equal(formatHandicapLabel(2), "+2");
  });

  test("passes handicap values through winner-only match view", () => {
    const view = winnerOnlyMatchView({
      activeSetIndex: 0,
      bestOfSets: 3,
      leftHandicap: 0,
      leftName: "홍길동",
      readOnly: false,
      rightHandicap: 3,
      rightName: "김철수",
      roomCompleted: false,
      sets: [],
    });

    assert.equal(view.left.handicap, 0);
    assert.equal(view.right.handicap, 3);
  });
});
