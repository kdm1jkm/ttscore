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

  test("only the matrix wrapper owns wide table scrolling", () => {
    assert.match(
      roomMatrix,
      /w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden/,
    );
    assert.match(
      roomMatrix,
      /table\.round-robin-grid|className="round-robin-grid/,
    );
    assert.match(roomMatrix, /\[min-width:var\(--matrix-min-width\)\]/);
  });
});
