import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  appendOptionalScoreTextDigit,
  appendScoreTextDigit,
  backspacedScore,
  backspaceOptionalScoreText,
  backspaceScoreText,
  defaultScoreText,
  optionalScoreTextValue,
  pushedScoreDigit,
  scoreTextValue,
} from "../../../src/components/ui/number-keypad-model.ts";
import { clampScoreValue } from "../../../src/domain/match/score-value.ts";

describe("domain / match / score keypad", () => {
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

  test("optional score keypad text keeps an empty value distinct from zero", () => {
    assert.equal(appendOptionalScoreTextDigit("", "0"), "0");
    assert.equal(appendOptionalScoreTextDigit("0", "7"), "7");
    assert.equal(backspaceOptionalScoreText("7"), "");
    assert.equal(optionalScoreTextValue(""), undefined);
    assert.equal(optionalScoreTextValue("0"), 0);
  });

  test("score values clamp to the allowed display range", () => {
    assert.equal(clampScoreValue(-1), 0);
    assert.equal(clampScoreValue(100), 99);
  });
});
