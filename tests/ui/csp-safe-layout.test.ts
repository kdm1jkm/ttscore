import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, test } from "node:test";
import { buildContentSecurityPolicy } from "../../src/server/csp.ts";

const sourceRoots = ["src/app", "src/components"];

function reactSourceFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    if (entry.isDirectory()) return reactSourceFiles(path);
    return /\.(?:tsx|jsx)$/.test(entry.name) ? [path] : [];
  });
}

function sourceMatches(pattern: RegExp) {
  return sourceRoots.flatMap(reactSourceFiles).flatMap((path) => {
    const source = readFileSync(path, "utf8");
    return pattern.test(source) ? [relative(".", path).replaceAll("\\", "/")] : [];
  });
}

describe("ui / CSP-safe layout", () => {
  test("tracks the only remaining React inline layout style", () => {
    assert.deepEqual(sourceMatches(/\bstyle\s*=\s*\{/), [
      "src/app/competition-console.tsx",
    ]);
    assert.deepEqual(sourceMatches(/\bCSSProperties\b/), []);

    const competitionConsole = readFileSync(
      "src/app/competition-console.tsx",
      "utf8",
    );
    assert.match(competitionConsole, /marginInlineStart:/);
    assert.match(competitionConsole, /Math\.min\(node\.depth - 1, 6\)/);
  });

  test("keeps matrix sizing in generated static CSS", () => {
    const globals = readFileSync("src/app/globals.css", "utf8");
    const roomMatrix = readFileSync(
      "src/app/r/[roomCode]/_matrix/room-matrix.tsx",
      "utf8",
    );

    assert.match(globals, /@source inline\("matrix-members-\{1\.\.64\}"\)/);
    assert.match(globals, /@utility matrix-members-\*/);
    assert.match(roomMatrix, /matrix-members-\$\{members\.length\}/);
    assert.doesNotMatch(roomMatrix, /\bstyle\s*=\s*\{/);
    assert.doesNotMatch(roomMatrix, /\bCSSProperties\b/);
  });

  test("keeps production CSP strict for style attributes", () => {
    const csp = buildContentSecurityPolicy("test-nonce", {
      nodeEnv: "production",
      supabaseUrl: "https://project.supabase.co",
    });

    assert.match(csp, /style-src 'self' 'nonce-test-nonce'/);
    assert.doesNotMatch(csp, /style-src-attr/);
    assert.doesNotMatch(csp, /unsafe-inline/);
  });
});
