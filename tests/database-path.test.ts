import assert from "node:assert/strict";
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

test("relative database path can use subdirectories under .data", () => {
  assert.equal(
    resolveDatabasePath("rooms/custom.sqlite"),
    resolve(process.cwd(), ".data/rooms/custom.sqlite"),
  );
});

test("relative database path strips explicit data directory prefixes", () => {
  assert.equal(
    resolveDatabasePath(".data\\rooms\\custom.sqlite"),
    resolve(process.cwd(), ".data/rooms/custom.sqlite"),
  );
  assert.equal(
    resolveDatabasePath("./.data/"),
    resolve(process.cwd(), ".data/ttscore.sqlite"),
  );
});

test("relative database path cannot escape .data", () => {
  assert.throws(
    () => resolveDatabasePath("../custom.sqlite"),
    /must stay inside \.data/,
  );
});

test("absolute database path stays absolute", () => {
  const databasePath = resolve(process.cwd(), "custom.sqlite");

  assert.equal(resolveDatabasePath(databasePath), databasePath);
});
