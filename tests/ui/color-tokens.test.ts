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
});
