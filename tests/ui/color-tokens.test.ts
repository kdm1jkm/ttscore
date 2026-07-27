import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const globals = readFileSync("src/app/globals.css", "utf8");

describe("ui / color tokens", () => {
  test("semantic colors derive from public UI parameters", () => {
    const expectedAliases = [
      "--background: var(--ui-page)",
      "--foreground: var(--ui-text)",
      "--primary: var(--ui-accent)",
      "--primary-foreground: var(--ui-on-accent)",
      "--destructive: var(--ui-danger)",
      "--border: var(--ui-border)",
      "--ring: var(--ui-accent)",
      "--sidebar: var(--ui-panel)",
    ];

    for (const alias of expectedAliases) {
      assert.ok(globals.includes(alias), `${alias} must use a UI parameter`);
    }
  });

  test("overlay and QR utility colors expose design parameters", () => {
    assert.match(globals, /--color-overlay:\s*var\(--ui-overlay\)/);
    assert.match(globals, /--color-qr-background:\s*var\(--ui-qr-background\)/);
  });

  test("theme variants and reduced motion keep explicit CSS contracts", () => {
    assert.match(globals, /\[data-theme="blue"\]\s*\{/);
    assert.match(globals, /\[data-theme="mono"\]\s*\{/);
    assert.match(globals, /\.dark\s*\{/);
    assert.match(globals, /:root\s*\{\s*color-scheme:\s*light/);
    assert.match(globals, /\[data-theme="blue"\]\s*\{\s*color-scheme:\s*light/);
    assert.match(globals, /\[data-theme="mono"\]\s*\{\s*color-scheme:\s*light/);
    assert.match(globals, /\.dark\s*\{\s*color-scheme:\s*dark/);
    assert.match(globals, /\.dark\s*\{[\s\S]*--ui-accent:\s*#60a5fa/);
    assert.doesNotMatch(globals, /\.dark\s*\{[\s\S]*--ui-accent:\s*#34d399/);
    assert.match(globals, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(globals, /transition-duration:\s*0\.01ms/);
    assert.match(globals, /animation-duration:\s*0\.01ms/);
    assert.match(globals, /animation-iteration-count:\s*1/);
  });
});
