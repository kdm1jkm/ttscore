import assert from "node:assert/strict";
import test from "node:test";
import { roomShareUrl, snapshotMembers } from "../src/server/room-snapshot.ts";

test("room share URL trims trailing origin slashes", () => {
  assert.equal(
    roomShareUrl("https://example.com///", "abc"),
    "https://example.com/r/abc",
  );
});

test("snapshot members map database names to public display names", () => {
  assert.deepEqual(
    snapshotMembers([{ display_name: "Alpha", id: "member-a" }]),
    [{ displayName: "Alpha", id: "member-a" }],
  );
});
