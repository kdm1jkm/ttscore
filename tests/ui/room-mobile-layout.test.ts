import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

const globals = readFileSync("src/app/globals.css", "utf8");
const roomPage = readFileSync(
  "src/app/r/[roomCode]/_room/room-page.tsx",
  "utf8",
);
const roomMatrix = readFileSync(
  "src/app/r/[roomCode]/_matrix/room-matrix.tsx",
  "utf8",
);

describe("ui / room mobile layout", () => {
  test("the document root can shrink to the viewport content width", () => {
    const htmlBlock = globals.match(/html\s*\{(?<body>[\s\S]*?)\}/)?.groups
      ?.body;

    assert.ok(htmlBlock, "the html base rule must exist");
    assert.match(htmlBlock, /@apply\s+font-sans/);
    assert.doesNotMatch(htmlBlock, /min-w-|min-width/);
    assert.doesNotMatch(globals, /html[\s\S]*?overflow-x-(?:hidden|clip)/);
  });

  test("the room shell owns the mobile gutter", () => {
    assert.match(
      roomPage,
      /max-\[620px\]:w-\[min\(calc\(100%_-_20px\),1240px\)\]/,
    );
    assert.match(roomPage, /as=\{Shell\}[\s\S]*<RoomClient/);
  });

  test("the matrix keeps readable cell spacing inside its scroll wrapper", () => {
    assert.match(
      roomMatrix,
      /w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden/,
    );
    assert.match(roomMatrix, /<RoundRobinGrid/);
    assert.match(roomMatrix, /w-\[min\(100%,var\(--matrix-mobile-width\)\)\]/);
    assert.match(
      roomMatrix,
      /min-\[621px\]:w-\[min\(100%,var\(--matrix-comfort-width\)\)\]/,
    );
    assert.match(roomMatrix, /\[min-width:var\(--matrix-min-width\)\]/);
    assert.match(roomMatrix, /col1: "w-px"/);
    assert.match(roomMatrix, /w-\[72px\] min-\[621px\]:w-28/);
  });

  test("matrix widths come from CSP-safe generated CSS utilities", () => {
    assert.match(globals, /@source inline\("matrix-members-\{1\.\.64\}"\)/);
    assert.match(globals, /@utility matrix-members-\*/);
    assert.match(globals, /--matrix-mobile-width: calc\(/);
    assert.match(globals, /--matrix-comfort-width: calc\(/);
    assert.match(globals, /--matrix-min-width: calc\(/);
    assert.match(globals, /--matrix-wide-min-width: calc\(/);
    assert.match(roomMatrix, /matrix-members-\$\{memberCount\}/);
    assert.match(roomMatrix, /matrix-aggregate-columns/);
    assert.doesNotMatch(roomMatrix, /style=\{matrixTableStyle/);
    assert.doesNotMatch(roomMatrix, /CSSProperties/);
  });
});
