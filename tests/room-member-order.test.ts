import assert from "node:assert/strict";
import test from "node:test";
import {
  memberMoveSortOrderUpdates,
  memberMoveSwap,
  memberSortOrderUpdates,
  shuffledMemberOrder,
} from "../src/server/room-member-order.ts";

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

test("member move swap returns adjacent sortable members", () => {
  const members = [
    { id: "a", sort_order: 1 },
    { id: "b", sort_order: 2 },
    { id: "c", sort_order: 3 },
  ];

  assert.deepEqual(memberMoveSwap(members, "b", "up"), {
    current: members[1],
    target: members[0],
  });
  assert.deepEqual(memberMoveSwap(members, "b", "down"), {
    current: members[1],
    target: members[2],
  });
  assert.equal(memberMoveSwap(members, "a", "up"), null);
  assert.equal(memberMoveSwap(members, "missing", "down"), null);
});

test("member move sort order updates swap adjacent sort values", () => {
  const members = [
    { id: "a", sort_order: 10 },
    { id: "b", sort_order: 20 },
    { id: "c", sort_order: 30 },
  ];

  assert.deepEqual(memberMoveSortOrderUpdates(members, "b", "up"), [
    { memberId: "b", sortOrder: 10 },
    { memberId: "a", sortOrder: 20 },
  ]);
  assert.deepEqual(memberMoveSortOrderUpdates(members, "a", "up"), []);
});

test("member sort order updates map order to one-based sort values", () => {
  assert.deepEqual(
    memberSortOrderUpdates([{ id: "b" }, { id: "c" }, { id: "a" }]),
    [
      { memberId: "b", sortOrder: 1 },
      { memberId: "c", sortOrder: 2 },
      { memberId: "a", sortOrder: 3 },
    ],
  );
});
