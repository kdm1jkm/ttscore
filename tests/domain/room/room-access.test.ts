import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { canEditRoom } from "../../../src/domain/room-access.ts";

describe("domain / room / room access", () => {
  test("only edit access permits room mutations", () => {
    assert.equal(canEditRoom("edit"), true);
    assert.equal(canEditRoom("view"), false);
  });
});
