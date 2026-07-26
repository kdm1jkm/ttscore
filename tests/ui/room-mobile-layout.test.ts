import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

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
    assert.match(roomPage, /<Shell[\s\S]*<RoomClient/);
  });

  test("the mobile matrix stays inside the shell gutter", () => {
    assert.match(
      roomMatrix,
      /w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden/,
    );
    assert.match(roomMatrix, /<table[\s\S]*className=\{`round-robin-grid/);
    assert.match(
      roomMatrix,
      /matrix-responsive-layout[\s\S]*mx-auto w-full min-w-0/,
    );
    assert.doesNotMatch(roomMatrix, /min-\[621px\]:table-auto/);
    assert.doesNotMatch(roomMatrix, /min-\[960px\]:table-auto/);
    assert.match(roomMatrix, /<col className="matrix-player-axis-column"/);
    assert.match(roomMatrix, /<col className="matrix-player-column"/);
    assert.match(
      globals,
      /\.matrix-responsive-layout\s*{\s*table-layout: fixed;/,
    );
    assert.match(globals, /@media \(min-width: 960px\)/);
    assert.match(
      globals,
      /@media \(min-width: 960px\)[\s\S]*\.matrix-responsive-layout\s*{\s*table-layout: auto;/,
    );
    assert.match(
      roomMatrix,
      /min-\[960px\]:w-\[min\(100%,var\(--matrix-comfort-width\)\)\]/,
    );
    assert.doesNotMatch(roomMatrix, /--matrix-min-width/);
  });

  test("matrix widths come from CSP-safe generated CSS utilities", () => {
    assert.match(globals, /@source inline\("matrix-members-\{1\.\.64\}"\)/);
    assert.match(globals, /@utility matrix-members-\*/);
    assert.match(globals, /--matrix-comfort-width: calc\(/);
    assert.match(globals, /--matrix-wide-min-width: calc\(/);
    assert.doesNotMatch(globals, /--matrix-min-width/);
    assert.match(roomMatrix, /matrix-members-\$\{members\.length\}/);
    assert.match(roomMatrix, /matrix-aggregate-columns/);
    assert.doesNotMatch(roomMatrix, /style=\{matrixTableStyle/);
    assert.doesNotMatch(roomMatrix, /CSSProperties/);
  });
});
