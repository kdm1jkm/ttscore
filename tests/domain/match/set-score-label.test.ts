import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setScoreDisplay } from "../../../src/app/r/[roomCode]/_matches/set-score-label.ts";

describe("domain / match / set score label", () => {
  test("set score display labels complete and empty score pairs", () => {
    assert.deepEqual(
      setScoreDisplay({ leftScore: 11, rightScore: 7, separator: "-" }),
      { hasScore: true, label: "11-7" },
    );
    assert.deepEqual(
      setScoreDisplay({ leftScore: undefined, rightScore: 7, separator: ":" }),
      { hasScore: false, label: "-:-" },
    );
  });
});
