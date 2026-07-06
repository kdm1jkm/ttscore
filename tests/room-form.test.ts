import assert from "node:assert/strict";
import test from "node:test";
import {
  isAllowedShortTextChar,
  sanitizeShortText,
} from "../src/app/actions/room-form.ts";

test("room form short text sanitizing trims control characters and length", () => {
  assert.equal(sanitizeShortText(" \u0000 A\u007fBCD ", 3), "ABC");
  assert.equal(sanitizeShortText(null, 10), "");
});

test("room form short text allows visible text only", () => {
  assert.equal(isAllowedShortTextChar("A"), true);
  assert.equal(isAllowedShortTextChar("\u0000"), false);
  assert.equal(isAllowedShortTextChar("\u007f"), false);
});
