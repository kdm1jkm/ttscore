import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createBrowserUuidV7String,
  isUuidV7String,
} from "../../src/lib/uuid-v7.ts";

test("browser UUIDv7 helper emits schema-compatible mutation ids", () => {
  const id = createBrowserUuidV7String(new Date("2026-07-22T00:00:00.000Z"));

  assert.equal(isUuidV7String(id), true);
  assert.match(
    id,
    /^019f871f-4000-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.equal(isUuidV7String("0198306f-2400-4000-8000-000000000000"), false);
});
