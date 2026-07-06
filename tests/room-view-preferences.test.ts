import assert from "node:assert/strict";
import test from "node:test";
import {
  nextRoomViewPreferences,
  normalizeRoomViewPreferences,
  parseRoomViewPreferencesJson,
} from "../src/lib/room-view-preferences.ts";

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

test("room view preferences parse persisted JSON through normalization", () => {
  assert.deepEqual(parseRoomViewPreferencesJson(null), {});
  assert.deepEqual(parseRoomViewPreferencesJson("bad"), {});
  assert.deepEqual(
    parseRoomViewPreferencesJson(
      JSON.stringify({
        matchInputSwaps: { keep: true, remove: "yes" },
        matchSortMode: "status",
        statusSortMode: "rank",
      }),
    ),
    {
      matchInputSwaps: { keep: true },
      matchSortMode: "status",
      statusSortMode: "rank",
    },
  );
});

test("room view preferences merge nested match input swaps", () => {
  assert.deepEqual(
    nextRoomViewPreferences(
      {
        matchInputSwaps: { keep: true, update: false },
        matchSortMode: "status",
      },
      {
        matchInputSwaps: { update: true },
        statusSortMode: "rank",
      },
    ),
    {
      matchInputSwaps: { keep: true, update: true },
      matchSortMode: "status",
      statusSortMode: "rank",
    },
  );
});
