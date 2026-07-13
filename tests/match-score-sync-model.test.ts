import assert from "node:assert/strict";
import test from "node:test";
import { applySavedMatchState } from "../src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts";

const draft = {
  activeSetIndex: 0,
  matchId: "match",
  roomCode: "room",
  sets: [],
  updatedAt: 1,
};

test("saved draft or final state replaces the transient draft", () => {
  for (const kind of ["draft", "final"] as const) {
    const calls: string[] = [];
    applySavedMatchState(
      {
        draft,
        kind,
        matchId: "match",
        refreshRoom: kind === "final",
        revision: 2,
      },
      {
        clearRemoteDraft: () => calls.push("clear"),
        replaceWithRemote: () => calls.push("replace"),
      },
    );
    assert.deepEqual(calls, ["replace"]);
  }
});

test("saved clear state clears the transient draft", () => {
  const calls: string[] = [];
  applySavedMatchState(
    {
      kind: "clear",
      matchId: "match",
      refreshRoom: true,
      revision: 2,
    },
    {
      clearRemoteDraft: () => calls.push("clear"),
      replaceWithRemote: () => calls.push("replace"),
    },
  );
  assert.deepEqual(calls, ["clear"]);
});
