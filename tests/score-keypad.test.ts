import assert from "node:assert/strict";
import test from "node:test";
import {
  appendScoreTextDigit,
  backspacedScore,
  backspaceScoreText,
  defaultScoreText,
  pushedScoreDigit,
  scoreTextValue,
} from "../src/lib/score-keypad.ts";
import { clampScoreValue, maximumScoreValue } from "../src/lib/score-values.ts";

test("score keypad text editing keeps zero fallback and max length", () => {
  assert.equal(appendScoreTextDigit("0", "7"), "7");
  assert.equal(appendScoreTextDigit("999", "9"), "999");
  assert.equal(backspaceScoreText("75"), "7");
  assert.equal(backspaceScoreText("7"), defaultScoreText);
  assert.equal(scoreTextValue("09"), 9);
  assert.equal(pushedScoreDigit(0, "9"), 9);
  assert.equal(pushedScoreDigit(9, "9"), 99);
  assert.equal(pushedScoreDigit(99, "9"), 99);
  assert.equal(backspacedScore(12), 1);
  assert.equal(backspacedScore(1), 0);
});

test("score values clamp to the allowed display range", () => {
  assert.equal(clampScoreValue(-1), 0);
  assert.equal(clampScoreValue(maximumScoreValue + 1), maximumScoreValue);
});
