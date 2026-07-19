import assert from "node:assert/strict";
import test from "node:test";
import { idIndexById } from "../../src/lib/id-index.ts";

test("id index maps item ids to one-based positions", () => {
  assert.deepEqual(
    [...idIndexById([{ id: "first" }, { id: "second" }])],
    [
      ["first", 1],
      ["second", 2],
    ],
  );
});
