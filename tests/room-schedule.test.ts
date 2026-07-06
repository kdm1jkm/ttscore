import assert from "node:assert/strict";
import test from "node:test";
import { scheduledMatchesForMembers } from "../src/server/room-schedule.ts";

test("scheduled matches use room member ids in sort order", () => {
  assert.deepEqual(
    scheduledMatchesForMembers([{ id: "b" }, { id: "a" }]).map((match) => [
      match.playerAId,
      match.playerBId,
    ]),
    [["b", "a"]],
  );
});
