import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

const roomRouteDirectory = join(process.cwd(), "src", "app", "r", "[roomCode]");
const globals = readFileSync(
  join(process.cwd(), "src", "app", "globals.css"),
  "utf8",
);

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
    assert.match(matrix, /w-\[min\(100%,var\(--matrix-mobile-width\)\)\]/);
    assert.match(
      matrix,
      /min-\[621px\]:w-\[min\(100%,var\(--matrix-comfort-width\)\)\]/,
    );
    assert.match(matrix, /\[min-width:var\(--matrix-min-width\)\]/);
    assert.match(
      matrix,
      /min-\[960px\]:\[min-width:var\(--matrix-wide-min-width\)\]/,
    );
    assert.match(
      matrix,
      /min-\[960px\]:mx-auto min-\[960px\]:w-fit min-\[960px\]:min-w-0/,
    );
    assert.match(matrix, /matrix-members-\$\{memberCount\}/);
    assert.match(matrix, /matrix-aggregate-columns/);
    assert.match(globals, /@utility matrix-members-\*/);
    assert.match(globals, /--matrix-mobile-width:/);
    assert.match(globals, /--matrix-comfort-width:/);
    assert.match(globals, /--matrix-min-width:/);
    assert.match(globals, /--matrix-wide-min-width:/);
    assert.doesNotMatch(matrix, /style=\{matrixTableStyle/);
    assert.doesNotMatch(matrix, /CSSProperties/);
  });

  test("status switches summary and aggregate columns at the existing boundary", () => {
    const sections = source("_room", "room-view-sections.tsx");
    const matrix = source("_matrix", "room-matrix.tsx");

    assert.match(sections, /min-\[960px\]:hidden/);
    assert.match(sections, /<RoundRobinSummary/);
    assert.match(matrix, /layout="matrix"/);
    assert.match(matrix, /min-\[960px\]:table-column/);
  });

  test("desktop status gives the matrix an intentional secondary surface", () => {
    const sections = source("_room", "room-view-sections.tsx");

    assert.match(sections, /data-slot="status-table-stage"/);
    assert.match(
      sections,
      /min-\[960px\]:rounded-2xl min-\[960px\]:border min-\[960px\]:border-border\/65/,
    );
    assert.match(sections, /min-\[960px\]:bg-muted\/55/);
    assert.match(sections, /min-\[960px\]:p-3/);
    assert.match(sections, /min-\[1280px\]:p-5/);
    assert.doesNotMatch(
      sections,
      /className="[^"\n]*(?:^|\s)(?:bg-muted\/55|p-3|rounded-2xl)(?:\s|$)/,
    );
  });

  test("matrix keeps table semantics and sticky participant headers", () => {
    const matrix = source("_matrix", "room-matrix.tsx");

    assert.match(matrix, /<RoundRobinGrid/);
    assert.match(matrix, /as="thead"/);
    assert.match(matrix, /<tbody>/);
    assert.match(matrix, /sticky left-0 z-20/);
    assert.match(matrix, /sticky left-0 z-10/);
  });
});
