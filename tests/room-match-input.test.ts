import assert from "node:assert/strict";
import test from "node:test";
import {
  playerFromInput,
  readMatchWriteTarget,
} from "../src/app/actions/room-match-input.ts";
import { createUuidV7String } from "../src/server/ids.ts";

test("match write target validates room code and match id", () => {
  const matchId = createUuidV7String();

  assert.deepEqual(
    readMatchWriteTarget({
      matchId,
      roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
    }),
    {
      matchId,
      roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
    },
  );
  assert.throws(
    () => readMatchWriteTarget({ matchId, roomCode: "bad" }),
    /방을 찾을 수 없습니다./,
  );
  assert.throws(
    () =>
      readMatchWriteTarget({
        matchId: "00000000-0000-4000-8000-000000000000",
        roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
      }),
    /경기를 찾을 수 없습니다./,
  );
});

test("match score input player defaults to A unless B is explicit", () => {
  assert.equal(playerFromInput("B"), "B");
  assert.equal(playerFromInput("A"), "A");
  assert.equal(playerFromInput("bad"), "A");
  assert.equal(playerFromInput(undefined), "A");
});
