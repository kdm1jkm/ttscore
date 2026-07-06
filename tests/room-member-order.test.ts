import assert from "node:assert/strict";
import test from "node:test";
import { shuffledMemberOrder } from "../src/server/room-member-order.ts";

test("member shuffle never keeps the same order when multiple members exist", () => {
  const members = [{ id: "a" }, { id: "b" }, { id: "c" }];

  assert.deepEqual(
    shuffledMemberOrder(members, () => 0).map((member) => member.id),
    ["b", "c", "a"],
  );
  assert.deepEqual(
    shuffledMemberOrder(members, (exclusiveMax) => exclusiveMax - 1).map(
      (member) => member.id,
    ),
    ["b", "c", "a"],
  );
});
