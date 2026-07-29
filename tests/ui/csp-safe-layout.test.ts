import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, test } from "node:test";
import { buildContentSecurityPolicy } from "../../src/server/csp.ts";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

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
    return pattern.test(source)
      ? [relative(".", path).replaceAll("\\", "/")]
      : [];
  });
}

describe("ui / CSP-safe layout", () => {
  test("keeps React layout free of inline style attributes", () => {
    assert.deepEqual(sourceMatches(/\bstyle\s*=\s*\{/), []);
    assert.deepEqual(sourceMatches(/\bCSSProperties\b/), []);
  });

  test("maps competition depth to finite static CSS classes", () => {
    const competitionConsole = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );
    const globals = readFileSync("src/app/globals.css", "utf8");

    assert.match(competitionConsole, /const depthClasses/);
    assert.match(
      competitionConsole,
      /Math\.min\(Math\.max\(depth - 1, 0\), 6\)/,
    );
    assert.match(competitionConsole, /depth=\{node\.depth\}/);
    assert.doesNotMatch(competitionConsole, /marginInlineStart/);

    const expectedMargins = [
      "0",
      "1.2rem",
      "2.4rem",
      "3.6rem",
      "4.8rem",
      "6rem",
      "7.2rem",
    ];
    for (const [depth, margin] of expectedMargins.entries()) {
      assert.match(
        globals,
        new RegExp(
          `\\.competition-node-depth-${depth}\\s*\\{[^}]*margin-inline-start:\\s*${margin.replace(".", "\\.")}`,
        ),
      );
    }
  });

  test("keeps matrix sizing in generated static CSS", () => {
    const globals = readFileSync("src/app/globals.css", "utf8");
    const roomMatrix = readFileSync(
      "src/app/r/[roomCode]/_matrix/room-matrix.tsx",
      "utf8",
    );

    assert.match(globals, /@source inline\("matrix-members-\{1\.\.64\}"\)/);
    assert.match(globals, /@utility matrix-members-\*/);
    assert.match(roomMatrix, /matrix-members-\$\{memberCount\}/);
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
