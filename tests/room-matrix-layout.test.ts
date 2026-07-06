import assert from "node:assert/strict";
import test from "node:test";
import { matrixTableSize } from "../src/app/r/[roomCode]/room-matrix-layout.ts";

test("matrix table size includes aggregate columns only when visible", () => {
  assert.deepEqual(matrixTableSize(4, false), {
    comfortWidth: 648,
    minWidth: 332,
    wideMinWidth: 496,
  });
  assert.deepEqual(matrixTableSize(4, true), {
    comfortWidth: 952,
    minWidth: 332,
    wideMinWidth: 800,
  });
});
