import assert from "node:assert/strict";
import test from "node:test";
import {
  matrixTableSize,
  matrixTableStyle,
} from "../src/app/r/[roomCode]/room-matrix-layout.ts";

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

test("matrix table style maps sizes to CSS variables", () => {
  assert.deepEqual(matrixTableStyle(matrixTableSize(2, false)), {
    "--matrix-comfort-width": "376px",
    "--matrix-min-width": "188px",
    "--matrix-wide-min-width": "272px",
  });
});
