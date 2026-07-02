import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { isAbsolute, resolve } from "node:path";
import test from "node:test";
import { resolveDatabasePath } from "../src/server/database-path.ts";

test("default database path resolves from current working directory", () => {
  const databasePath = resolveDatabasePath(undefined);

  assert.equal(isAbsolute(databasePath), true);
  assert.equal(databasePath, resolve(process.cwd(), ".data/ttscore.sqlite"));
});

test("relative database path resolves from current working directory", () => {
  assert.equal(
    resolveDatabasePath("custom.sqlite"),
    resolve(process.cwd(), ".data/custom.sqlite"),
  );
});

test("relative database path resolves under tmp on Vercel", () => {
  const previous = process.env.VERCEL;
  process.env.VERCEL = "1";

  try {
    assert.equal(
      resolveDatabasePath(".data/custom.sqlite"),
      resolve(tmpdir(), "custom.sqlite"),
    );
  } finally {
    if (previous === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = previous;
    }
  }
});

test("absolute database path stays absolute", () => {
  const databasePath = resolve(process.cwd(), "custom.sqlite");

  assert.equal(resolveDatabasePath(databasePath), databasePath);
});
