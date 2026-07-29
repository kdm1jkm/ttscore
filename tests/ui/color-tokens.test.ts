import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

const globals = readFileSync("src/app/globals.css", "utf8");

const baseTheme = themeVariables(":root");
const themes = {
  light: baseTheme,
  blue: { ...baseTheme, ...themeVariables('[data-theme="blue"]') },
  mono: { ...baseTheme, ...themeVariables('[data-theme="mono"]') },
  dark: { ...baseTheme, ...themeVariables(".dark") },
};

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
    assert.match(globals, /\.dark\s*\{[\s\S]*--ui-page:\s*#111315/);
    assert.doesNotMatch(globals, /\.dark\s*\{[\s\S]*--ui-page:\s*#0f172a/);
    assert.doesNotMatch(globals, /\.dark\s*\{[\s\S]*--ui-accent:\s*#34d399/);
    assert.match(globals, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(globals, /transition-duration:\s*0\.01ms/);
    assert.match(globals, /animation-duration:\s*0\.01ms/);
    assert.match(globals, /animation-iteration-count:\s*1/);
  });

  test("supported themes keep text and controls at WCAG AA contrast", () => {
    for (const [name, theme] of Object.entries(themes)) {
      assertContrast(name, "page text", theme["--ui-page"], theme["--ui-text"]);
      assertContrast(
        name,
        "muted text",
        theme["--ui-page"],
        theme["--ui-muted"],
      );
      assertContrast(
        name,
        "primary control",
        theme["--ui-accent"],
        theme["--ui-on-accent"],
      );
    }
  });
});

function themeVariables(selector: string) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = globals.match(
    new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\}`),
  );
  assert.ok(block, `${selector} theme block must exist`);

  return Object.fromEntries(
    [...block[1].matchAll(/(--ui-[\w-]+):\s*(#[\da-fA-F]{6})\s*;/g)].map(
      ([, property, value]) => [property, value],
    ),
  );
}

function assertContrast(
  theme: string,
  pair: string,
  background: string | undefined,
  foreground: string | undefined,
) {
  assert.ok(background, `${theme} ${pair} background must be a hex color`);
  assert.ok(foreground, `${theme} ${pair} foreground must be a hex color`);
  assert.ok(
    contrastRatio(background, foreground) >= 4.5,
    `${theme} ${pair} must meet WCAG AA contrast`,
  );
}

function contrastRatio(first: string, second: string) {
  const lighter = Math.max(luminance(first), luminance(second));
  const darker = Math.min(luminance(first), luminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    ?.map((value) => Number.parseInt(value, 16) / 255);
  assert.ok(channels, `${hex} must be a six-digit hex color`);

  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
