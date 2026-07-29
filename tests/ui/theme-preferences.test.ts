import assert from "node:assert/strict";
import { describe, test } from "node:test";
import vm from "node:vm";
import {
  applyThemePreference,
  parseThemePreference,
  readThemePreference,
  resolveThemePreference,
  THEME_INITIALIZATION_SCRIPT,
  THEME_STORAGE_KEY,
  writeThemePreference,
} from "../../src/components/ttscore/theme-preferences.ts";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

describe("ui / theme preferences", () => {
  test("accepts supported values and falls back to system", () => {
    for (const preference of ["system", "light", "dark", "blue", "mono"]) {
      assert.equal(parseThemePreference(preference), preference);
    }

    assert.equal(parseThemePreference(null), "system");
    assert.equal(parseThemePreference("sepia"), "system");
  });

  test("resolves only system from the operating-system preference", () => {
    assert.equal(resolveThemePreference("system", false), "light");
    assert.equal(resolveThemePreference("system", true), "dark");
    assert.equal(resolveThemePreference("light", true), "light");
    assert.equal(resolveThemePreference("blue", true), "blue");
  });

  test("normalizes dark class and palette data during every transition", () => {
    const classes = new Set<string>();
    const root = {
      classList: {
        toggle(name: string, force?: boolean) {
          if (force) classes.add(name);
          else classes.delete(name);
          return Boolean(force);
        },
      },
      dataset: {} as DOMStringMap,
    };

    applyThemePreference(root, "blue", false);
    assert.deepEqual(root.dataset, {
      theme: "blue",
      themePreference: "blue",
    });
    assert.equal(classes.has("dark"), false);

    applyThemePreference(root, "dark", false);
    assert.deepEqual(root.dataset, { themePreference: "dark" });
    assert.equal(classes.has("dark"), true);

    applyThemePreference(root, "system", false);
    assert.deepEqual(root.dataset, { themePreference: "system" });
    assert.equal(classes.has("dark"), false);
  });

  test("reads, writes, and safely recovers when storage is unavailable", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem(key: string) {
        return values.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        values.set(key, value);
      },
    };

    assert.equal(readThemePreference(storage), "system");
    assert.equal(writeThemePreference(storage, "mono"), true);
    assert.equal(values.get(THEME_STORAGE_KEY), "mono");
    assert.equal(readThemePreference(storage), "mono");

    const unavailable = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    assert.equal(readThemePreference(unavailable), "system");
    assert.equal(writeThemePreference(unavailable, "dark"), false);
  });

  test("initialization script applies storage before hydration", () => {
    const result = runInitializationScript("mono", true);
    assert.equal(result.dataset.themePreference, "mono");
    assert.equal(result.dataset.theme, "mono");
    assert.equal(result.dark, false);

    const fallback = runInitializationScript("sepia", true);
    assert.equal(fallback.dataset.themePreference, "system");
    assert.equal(fallback.dataset.theme, undefined);
    assert.equal(fallback.dark, true);
  });

  test("root layout uses the request nonce before hydration", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");

    assert.match(layout, /<Suspense fallback=\{null\}>/);
    assert.match(layout, /<RequestDocument>\{children\}<\/RequestDocument>/);
    assert.match(layout, /async function RequestDocument/);
    assert.match(layout, /headers\(\)/);
    assert.match(layout, /get\("x-nonce"\)/);
    assert.match(layout, /<script/);
    assert.match(layout, /dangerouslySetInnerHTML/);
    assert.match(
      layout,
      /<script[\s\S]*nonce=\{nonce\}[\s\S]*suppressHydrationWarning[\s\S]*\/>/,
    );
    assert.match(layout, /THEME_INITIALIZATION_SCRIPT/);
    assert.doesNotMatch(layout, /from "next\/script"/);
  });
});

function runInitializationScript(stored: string | null, systemDark: boolean) {
  const dataset: Record<string, string> = { theme: "stale" };
  let dark = false;
  const context = {
    document: {
      documentElement: {
        classList: {
          toggle(name: string, force: boolean) {
            if (name === "dark") dark = force;
          },
        },
        dataset,
      },
    },
    localStorage: {
      getItem(key: string) {
        assert.equal(key, THEME_STORAGE_KEY);
        return stored;
      },
    },
    matchMedia(query: string) {
      assert.equal(query, "(prefers-color-scheme: dark)");
      return { matches: systemDark };
    },
  };

  vm.runInNewContext(THEME_INITIALIZATION_SCRIPT, context);
  return { dark, dataset };
}
