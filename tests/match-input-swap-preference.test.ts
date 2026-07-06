import assert from "node:assert/strict";
import test from "node:test";
import { matchInputSwapPreferenceKey } from "../src/app/r/[roomCode]/m/[matchIndex]/match-input-swap-preference-key.ts";

test("match input swap preference key scopes a match to its room", () => {
  assert.equal(
    matchInputSwapPreferenceKey("room-a", "match-1"),
    "room-a:match-1",
  );
  assert.notEqual(
    matchInputSwapPreferenceKey("room-a", "match-1"),
    matchInputSwapPreferenceKey("room-b", "match-1"),
  );
});
