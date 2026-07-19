import assert from "node:assert/strict";
import test from "node:test";
import { canEditRoom } from "../../../src/domain/room-access.ts";

test("only edit access permits room mutations", () => {
  assert.equal(canEditRoom("edit"), true);
  assert.equal(canEditRoom("view"), false);
});
