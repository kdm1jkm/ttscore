import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  clampZeroBasedIndex,
  finiteNumberOrUndefined,
  integerOrZero,
} from "../../src/lib/numbers.ts";

describe("lib / number normalization", () => {
  test("number helpers normalize action-safe numbers", () => {
    assert.equal(integerOrZero("7.9"), 7);
    assert.equal(integerOrZero("bad"), 0);
    assert.equal(finiteNumberOrUndefined(3.5), 3.5);
    assert.equal(finiteNumberOrUndefined(Number.POSITIVE_INFINITY), undefined);
    assert.equal(finiteNumberOrUndefined("3"), undefined);
    assert.equal(clampZeroBasedIndex(9, 3), 2);
    assert.equal(clampZeroBasedIndex(-1, 3), 0);
    assert.equal(clampZeroBasedIndex(9, 0), 0);
  });
});
