import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";

const roomRouteDirectory = join(process.cwd(), "src", "app", "r", "[roomCode]");

function source(...segments: string[]) {
  return readFileSync(join(roomRouteDirectory, ...segments), "utf8");
}

describe("ui / room status layout", () => {
  test("matrix owns horizontal scrolling and keeps participant-based widths", () => {
    const matrix = source("_matrix", "room-matrix.tsx");

    assert.match(
      matrix,
      /w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden/,
    );
    assert.match(
      matrix,
      /round-robin-grid mx-auto w-\[min\(100%,var\(--matrix-comfort-width\)\)\]/,
    );
    assert.match(matrix, /\[min-width:var\(--matrix-min-width\)\]/);
    assert.match(
      matrix,
      /min-\[960px\]:\[min-width:var\(--matrix-wide-min-width\)\]/,
    );
    assert.match(matrix, /"--matrix-comfort-width"/);
    assert.match(matrix, /"--matrix-min-width"/);
    assert.match(matrix, /"--matrix-wide-min-width"/);
  });

  test("status switches summary and aggregate columns at the existing boundary", () => {
    const sections = source("_room", "room-view-sections.tsx");
    const matrix = source("_matrix", "room-matrix.tsx");

    assert.match(sections, /className="min-\[960px\]:hidden"/);
    assert.match(sections, /<RoundRobinSummary/);
    assert.match(matrix, /min-\[960px\]:table-cell/);
    assert.match(matrix, /min-\[960px\]:table-column/);
  });

  test("matrix keeps table semantics and sticky participant headers", () => {
    const matrix = source("_matrix", "room-matrix.tsx");

    assert.match(matrix, /<table/);
    assert.match(matrix, /<thead/);
    assert.match(matrix, /<tbody>/);
    assert.match(matrix, /<th className="sticky left-0 z-20/);
    assert.match(matrix, /<th className="sticky left-0 z-10/);
  });
});
