import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { matrixCellTone } from "../app/features/room/_matrix/room-matrix-cell-tone.ts";

describe("domain / room / room matrix cell tone", () => {
  test("matrix cell tone labels every visible match state", () => {
    assert.deepEqual(
      [
        matrixCellTone("not-played").label,
        matrixCellTone("in-progress").label,
        matrixCellTone("completed-win").label,
        matrixCellTone("completed-loss").label,
      ],
      ["미실시", "실시 중", "실시(승)", "실시(패)"],
    );
  });

  test("matrix cell tone colors score text by state", () => {
    assert.equal(
      matrixCellTone("not-played").scoreClass,
      "text-muted-foreground",
    );
    assert.equal(matrixCellTone("in-progress").scoreClass, "text-foreground");
    assert.equal(matrixCellTone("completed-win").scoreClass, "text-foreground");
    assert.equal(
      matrixCellTone("completed-loss").scoreClass,
      "text-muted-foreground",
    );
  });

  test("matrix cell tone separates win, loss, and unfinished backgrounds", () => {
    assert.equal(
      matrixCellTone("completed-win").toneClass,
      "bg-matrix-win text-foreground",
    );
    assert.equal(
      matrixCellTone("completed-loss").toneClass,
      "bg-muted text-foreground",
    );
    assert.equal(
      matrixCellTone("in-progress").toneClass,
      "bg-card text-foreground",
    );
    assert.equal(
      matrixCellTone("not-played").toneClass,
      "bg-card text-foreground",
    );
  });
});
