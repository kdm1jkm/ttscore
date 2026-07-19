import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GET } from "../../src/app/health/route.ts";

describe("http / health route", () => {
  test("health route returns an OK JSON response", async () => {
    const response = GET();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "application/json");
    assert.deepEqual(await response.json(), { status: "ok" });
  });
});
