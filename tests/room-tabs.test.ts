import assert from "node:assert/strict";
import test from "node:test";
import {
  roomHref,
  roomMatchHref,
  roomTabFromSegment,
  roomTabHref,
  roomTabLabel,
  roomTabSegment,
} from "../src/app/r/[roomCode]/room-tabs.ts";

test("room tabs map labels, segments, and hrefs from one tab source", () => {
  assert.equal(roomTabLabel("status"), "현황");
  assert.equal(roomTabSegment("matches"), "matches");
  assert.equal(roomTabFromSegment("status"), "status");
  assert.equal(roomTabFromSegment("bad"), null);
  assert.equal(
    roomTabHref({ roomCode: "room-code", tab: "matches" }),
    "/r/room-code/matches",
  );
});

test("room href helpers build room and match paths", () => {
  assert.equal(roomHref("room-code"), "/r/room-code");
  assert.equal(
    roomMatchHref({ matchIndex: 3, roomCode: "room-code" }),
    "/r/room-code/m/3",
  );
});
