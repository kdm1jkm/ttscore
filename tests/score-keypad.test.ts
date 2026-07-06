import assert from "node:assert/strict";
import test from "node:test";
import {
  appendScoreDigit,
  backspaceScoreText,
  scoreTextValue,
} from "../src/lib/score-keypad.ts";

test("score keypad text editing keeps zero fallback and max length", () => {
  assert.equal(appendScoreDigit("0", "7", 2), "7");
  assert.equal(appendScoreDigit("7", "5", 2), "75");
  assert.equal(appendScoreDigit("75", "3", 2), "75");
  assert.equal(backspaceScoreText("75"), "7");
  assert.equal(backspaceScoreText("7"), "0");
  assert.equal(scoreTextValue("09"), 9);
});
