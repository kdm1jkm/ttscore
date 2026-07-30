import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  defaultAggregateSortMode,
  defaultMatchSortMode,
  isAggregateSortMode,
  isMatchSortMode,
} from "../../src/app/r/[roomCode]/_room/sort-modes.ts";

describe("ui / room sort modes", () => {
  test("room sort mode guards accept only persisted view sort modes", () => {
    assert.equal(isAggregateSortMode("index"), true);
    assert.equal(isAggregateSortMode("rank"), true);
    assert.equal(isAggregateSortMode("status"), false);

    assert.equal(isMatchSortMode("index"), true);
    assert.equal(isMatchSortMode("status"), true);
    assert.equal(isMatchSortMode("rank"), false);
  });

  test("room sort mode defaults start from index order", () => {
    assert.equal(defaultAggregateSortMode, "index");
    assert.equal(defaultMatchSortMode, "index");
  });
});
