import assert from "node:assert/strict";
import test from "node:test";
import { roomMessages } from "../src/server/room-messages.ts";

test("room domain messages keep lookup failures consistent", () => {
  assert.equal(roomMessages.memberNotFound, "참가자를 찾을 수 없습니다.");
  assert.equal(roomMessages.matchNotFound, "경기를 찾을 수 없습니다.");
  assert.equal(
    roomMessages.missingProgressScore,
    "진행 점수를 찾을 수 없습니다.",
  );
});
