import assert from "node:assert/strict";
import test from "node:test";
import {
  readChangeMatchDraftScoreInput,
  readSaveMatchDraftInput,
} from "../src/app/actions/room-match-input.ts";
import { createUuidV7String } from "../src/server/ids.ts";
import { roomMessages } from "../src/server/room-messages.ts";

test("match write target validates room code and match id", () => {
  const matchId = createUuidV7String();

  assert.deepEqual(
    readSaveMatchDraftInput({
      activeSetIndex: 0,
      matchId,
      roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
      sets: [],
    }),
    {
      activeSetIndex: 0,
      matchId,
      roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
      sets: [],
    },
  );
  assert.throws(
    () =>
      readSaveMatchDraftInput({
        activeSetIndex: 0,
        matchId,
        roomCode: "bad",
        sets: [],
      }),
    /방을 찾을 수 없습니다./,
  );
  assert.throws(
    () =>
      readSaveMatchDraftInput({
        activeSetIndex: 0,
        matchId: "00000000-0000-4000-8000-000000000000",
        roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
        sets: [],
      }),
    { message: roomMessages.matchNotFound },
  );
});

test("match score input player defaults to A unless B is explicit", () => {
  const base = {
    delta: 1,
    matchId: createUuidV7String(),
    roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
    score: undefined,
    setIndex: 0,
  };

  assert.equal(
    readChangeMatchDraftScoreInput({ ...base, player: "B" }).player,
    "B",
  );
  assert.equal(
    readChangeMatchDraftScoreInput({ ...base, player: "A" }).player,
    "A",
  );
  assert.equal(
    readChangeMatchDraftScoreInput({ ...base, player: "bad" }).player,
    "A",
  );
  assert.equal(
    readChangeMatchDraftScoreInput({ ...base, player: undefined }).player,
    "A",
  );
});
