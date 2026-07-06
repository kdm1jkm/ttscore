import assert from "node:assert/strict";
import test from "node:test";
import { normalizeRoomViewPreferences } from "../src/lib/room-view-preferences.ts";

test("room view preferences keep only persisted view settings", () => {
  assert.deepEqual(normalizeRoomViewPreferences(null), {});
  assert.deepEqual(
    normalizeRoomViewPreferences({
      matchInputSwaps: {
        keep: true,
        remove: "yes",
      },
      matchSortMode: "status",
      statusSortMode: "rank",
      unknown: "ignored",
    }),
    {
      matchInputSwaps: { keep: true },
      matchSortMode: "status",
      statusSortMode: "rank",
    },
  );
  assert.deepEqual(
    normalizeRoomViewPreferences({
      matchSortMode: "rank",
      statusSortMode: "status",
    }),
    {},
  );
});
