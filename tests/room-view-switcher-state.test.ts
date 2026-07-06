import assert from "node:assert/strict";
import test from "node:test";
import {
  matchSortOptions,
  roomSortSwitcherKind,
  roomSortSwitcherLabel,
  statusSortOptions,
} from "../src/app/r/[roomCode]/room-view-switcher-state.ts";

test("room sort switcher follows the active tab", () => {
  assert.equal(roomSortSwitcherKind("status"), "status");
  assert.equal(roomSortSwitcherLabel("status"), "현황 정렬");
  assert.equal(roomSortSwitcherKind("matches"), "match");
  assert.equal(roomSortSwitcherLabel("matches"), "경기 정렬");
});

test("room sort switcher options keep visible order", () => {
  assert.deepEqual(
    statusSortOptions.map((option) => option.label),
    ["선수순", "순위순"],
  );
  assert.deepEqual(
    matchSortOptions.map((option) => option.label),
    ["순서순", "현황순"],
  );
});
