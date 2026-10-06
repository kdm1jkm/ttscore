import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { describe, test } from "node:test";

describe("integration / supabase / supabase migrations", () => {
  const root = new URL("../../../", import.meta.url);
  const migrationsDirectory = new URL("supabase/migrations/", root);
  const migrationFiles = readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  test("migration timestamps stay unique", () => {
    assert.equal(
      new Set(migrationFiles.map((file) => file.slice(0, 14))).size,
      migrationFiles.length,
    );
  });
});
