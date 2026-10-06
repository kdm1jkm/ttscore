import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  readChangeMatchDraftScoreInput,
  readMatchSetServerInput,
  readSaveMatchDraftInput,
} from "../../../src/app/_actions/room/match-input.ts";
import { roomMessages } from "../../../src/domain/room/messages.ts";
import { createUuidV7String } from "../../../src/server/ids.ts";

describe("domain / match / room match input", () => {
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

  test("score operations validate exact targets and safe integer deltas", () => {
    const matchId = createUuidV7String();
    const input = {
      id: createUuidV7String(),
      matchId,
      generation: matchId,
      roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
      changes: [
        { setIndex: 0, player: "A" as const, delta: 5 },
        { setIndex: 1, player: "B" as const, delta: -3 },
      ],
    };
    assert.deepEqual(readChangeMatchDraftScoreInput(input), input);
    for (const delta of [0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() =>
        readChangeMatchDraftScoreInput({
          ...input,
          changes: [{ setIndex: 0, player: "A", delta }],
        }),
      );
    }
    assert.throws(() =>
      readChangeMatchDraftScoreInput({ ...input, id: "bad" }),
    );
    assert.throws(() =>
      readChangeMatchDraftScoreInput({ ...input, generation: "bad" }),
    );
    assert.throws(() =>
      readChangeMatchDraftScoreInput({
        ...input,
        changes: [{ setIndex: -1, player: "A", delta: 1 }],
      }),
    );
    assert.throws(() =>
      readChangeMatchDraftScoreInput({
        ...input,
        changes: [input.changes[0], input.changes[0]],
      }),
    );
    assert.throws(() =>
      readChangeMatchDraftScoreInput({ ...input, changes: [] }),
    );
    assert.throws(() =>
      readChangeMatchDraftScoreInput({
        ...input,
        score: 10,
      } as unknown as Parameters<typeof readChangeMatchDraftScoreInput>[0]),
    );
    assert.throws(() =>
      readChangeMatchDraftScoreInput({
        matchId,
        roomCode: input.roomCode,
        player: "A",
        score: 10,
        setIndex: 0,
      } as unknown as Parameters<typeof readChangeMatchDraftScoreInput>[0]),
    );
    assert.deepEqual(
      readSaveMatchDraftInput({
        matchId,
        roomCode: input.roomCode,
        operation: {
          id: input.id,
          matchId,
          generation: matchId,
          changes: input.changes,
        },
      }),
      {
        matchId,
        roomCode: input.roomCode,
        operation: {
          id: input.id,
          matchId,
          generation: matchId,
          changes: input.changes,
        },
      },
    );
  });
});

test("server input accepts only the room, match, and bounded set index", () => {
  const input = readMatchSetServerInput({
    matchId: createUuidV7String(),
    roomCode: "AZ8vV1mMfjmL9aISA9rCOQ",
    setIndex: 99,
  });

  assert.deepEqual(input, {
    matchId: input.matchId,
    roomCode: input.roomCode,
    setIndex: 6,
  });
  assert.equal("initialServer" in input, false);
});
