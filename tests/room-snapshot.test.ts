import assert from "node:assert/strict";
import test from "node:test";
import { roomShareUrl } from "../src/server/room-snapshot.ts";

test("room share URL trims trailing origin slashes", () => {
  assert.equal(
    roomShareUrl("https://example.com///", "abc"),
    "https://example.com/r/abc",
  );
});
