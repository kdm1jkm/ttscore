import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  readRoomViewPreferences,
  updateRoomViewPreferences,
} from "../../src/app/r/[roomCode]/_room/view-preferences.ts";

function withStorage(
  values: Record<string, string>,
  run: (values: Record<string, string>) => void,
) {
  const localStorage = {
    getItem: (key: string) => values[key] ?? null,
    setItem: (key: string, value: string) => {
      values[key] = value;
    },
  };

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage },
  });

  try {
    run(values);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
}

describe("ui / room view preferences", () => {
  test("room view preferences keep only persisted view settings", () => {
    withStorage(
      {
        "ttscore:room-view:room": JSON.stringify({
          matchInputSwaps: {
            keep: true,
            remove: "yes",
          },
          matchSortMode: "status",
          statusSortMode: "rank",
          unknown: "ignored",
        }),
      },
      () => {
        assert.deepEqual(readRoomViewPreferences("room"), {
          matchInputSwaps: { keep: true },
          matchSortMode: "status",
          statusSortMode: "rank",
        });
      },
    );

    withStorage(
      {
        "ttscore:room-view:room": JSON.stringify({
          matchSortMode: "rank",
          statusSortMode: "status",
        }),
      },
      () => {
        assert.deepEqual(readRoomViewPreferences("room"), {});
      },
    );
  });

  test("room view preferences parse persisted JSON through normalization", () => {
    withStorage({}, () => {
      assert.deepEqual(readRoomViewPreferences("missing"), {});
    });
    withStorage({ "ttscore:room-view:room": "bad" }, () => {
      assert.deepEqual(readRoomViewPreferences("room"), {});
    });
    withStorage(
      {
        "ttscore:room-view:room": JSON.stringify({
          matchInputSwaps: { keep: true, remove: "yes" },
          matchSortMode: "status",
          statusSortMode: "rank",
        }),
      },
      () => {
        assert.deepEqual(readRoomViewPreferences("room"), {
          matchInputSwaps: { keep: true },
          matchSortMode: "status",
          statusSortMode: "rank",
        });
      },
    );
  });

  test("room view preferences merge nested match input swaps", () => {
    withStorage(
      {
        "ttscore:room-view:room": JSON.stringify({
          matchInputSwaps: { keep: true, update: false },
          matchSortMode: "status",
        }),
      },
      (values) => {
        updateRoomViewPreferences("room", {
          matchInputSwaps: { update: true },
          statusSortMode: "rank",
        });
        assert.deepEqual(JSON.parse(values["ttscore:room-view:room"] ?? ""), {
          matchInputSwaps: { keep: true, update: true },
          matchSortMode: "status",
          statusSortMode: "rank",
        });
      },
    );
  });
});
