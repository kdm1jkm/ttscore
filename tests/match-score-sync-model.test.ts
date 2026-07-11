import assert from "node:assert/strict";
import test from "node:test";
import { applySavedMatchState } from "../src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts";

test("saved match state replaces a draft through the injected target", () => {
  const calls: string[] = [];
  applySavedMatchState(
    {
      draft: {
        activeSetIndex: 0,
        matchId: "match",
        roomCode: "room",
        sets: [],
      },
    },
    {
      clearRemoteDraft: () => calls.push("clear"),
      replaceWithRemote: () => calls.push("replace"),
    },
  );
  assert.deepEqual(calls, ["replace"]);
});

test("saved final match state clears the transient draft", () => {
  const calls: string[] = [];
  applySavedMatchState(
    { matchCompleted: true },
    {
      clearRemoteDraft: () => calls.push("clear"),
      replaceWithRemote: () => calls.push("replace"),
    },
  );
  assert.deepEqual(calls, ["clear"]);
});
