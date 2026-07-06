import assert from "node:assert/strict";
import test from "node:test";
import { roomSortSwitcherState } from "../src/app/r/[roomCode]/room-view-switcher-state.ts";

test("room sort switcher follows the active tab", () => {
  assert.equal(roomSortSwitcherState("status").kind, "status");
  assert.equal(roomSortSwitcherState("status").label, "현황 정렬");
  assert.equal(roomSortSwitcherState("matches").kind, "match");
  assert.equal(roomSortSwitcherState("matches").label, "경기 정렬");
});

test("room sort switcher options keep visible order", () => {
  assert.deepEqual(
    roomSortSwitcherState("status").options.map((option) => option.label),
    ["선수순", "순위순"],
  );
  assert.deepEqual(
    roomSortSwitcherState("matches").options.map((option) => option.label),
    ["순서순", "현황순"],
  );
});
