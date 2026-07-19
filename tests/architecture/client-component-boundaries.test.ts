import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, test } from "node:test";

const roomRouteDirectory = join(process.cwd(), "src", "app", "r", "[roomCode]");

describe("client component boundaries", () => {
  test("room routes expose only intentional client component entry points", () => {
    const clientEntryPoints = sourceFiles(roomRouteDirectory)
      .filter((path) => readFileSync(path, "utf8").startsWith('"use client";'))
      .map((path) => relative(roomRouteDirectory, path).replaceAll("\\", "/"))
      .sort();

    assert.deepEqual(clientEntryPoints, [
      "_room/room-client.tsx",
      "m/[matchIndex]/match-input-client.tsx",
      "m/[matchIndex]/winner-only-match-input.tsx",
    ]);
  });

  test("room route pages render through the server page composition", () => {
    const roomPage = readFileSync(join(roomRouteDirectory, "page.tsx"), "utf8");
    const tabPage = readFileSync(
      join(roomRouteDirectory, "[tab]", "page.tsx"),
      "utf8",
    );
    const serverComposition = readFileSync(
      join(roomRouteDirectory, "_room", "room-page.tsx"),
      "utf8",
    );

    assert.match(roomPage, /<RoomPageView/);
    assert.match(tabPage, /<RoomPageView/);
    assert.doesNotMatch(roomPage, /<RoomClient/);
    assert.doesNotMatch(tabPage, /<RoomClient/);
    assert.match(serverComposition, /<Shell/);
    assert.match(serverComposition, /identity={<RoomIdentity/);
  });

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name);

      if (entry.isDirectory()) {
        return sourceFiles(path);
      }

      return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
    });
  }
});
