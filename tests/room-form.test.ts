import assert from "node:assert/strict";
import test from "node:test";
import { readDisplayName, readRoomName } from "../src/app/actions/room-form.ts";

test("room form text readers trim control characters and length", () => {
  const roomForm = new FormData();
  roomForm.set("name", ` \u0000 ${"A".repeat(90)}\u007f `);

  const displayForm = new FormData();
  displayForm.set("displayName", " \u0000 A\u007fBCD ");

  assert.equal(readRoomName(roomForm), "A".repeat(80));
  assert.equal(readDisplayName(displayForm), "ABCD");
});
