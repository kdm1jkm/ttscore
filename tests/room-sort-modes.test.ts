import assert from "node:assert/strict";
import test from "node:test";
import {
  isAggregateSortMode,
  isMatchSortMode,
} from "../src/lib/room-sort-modes.ts";

test("room sort mode guards accept only persisted view sort modes", () => {
  assert.equal(isAggregateSortMode("index"), true);
  assert.equal(isAggregateSortMode("rank"), true);
  assert.equal(isAggregateSortMode("status"), false);

  assert.equal(isMatchSortMode("index"), true);
  assert.equal(isMatchSortMode("status"), true);
  assert.equal(isMatchSortMode("rank"), false);
});
