import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeShortText } from "../src/app/actions/room-form.ts";

test("room form short text sanitizing trims control characters and length", () => {
  assert.equal(sanitizeShortText(" \u0000 A\u007fBCD ", 3), "ABC");
  assert.equal(sanitizeShortText(null, 10), "");
});
