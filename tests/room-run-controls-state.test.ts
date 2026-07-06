import assert from "node:assert/strict";
import test from "node:test";
import { runControlState } from "../src/app/r/[roomCode]/room-run-controls-state.ts";

test("run controls show start, complete, or nothing from room state", () => {
  assert.deepEqual(
    runControlState({ hasMatches: false, isCompleted: false, memberCount: 1 }),
    {
      canGenerateSchedule: false,
      showCompleteAction: false,
      showStartAction: true,
      startActionTitle: "참가자 2명 이상 필요",
    },
  );
  assert.deepEqual(
    runControlState({ hasMatches: false, isCompleted: false, memberCount: 2 }),
    {
      canGenerateSchedule: true,
      showCompleteAction: false,
      showStartAction: true,
      startActionTitle: "경기 시작",
    },
  );
  assert.equal(
    runControlState({ hasMatches: true, isCompleted: false, memberCount: 2 })
      .showCompleteAction,
    true,
  );
  assert.deepEqual(
    runControlState({ hasMatches: true, isCompleted: true, memberCount: 2 }),
    {
      canGenerateSchedule: false,
      showCompleteAction: false,
      showStartAction: false,
      startActionTitle: "경기 시작",
    },
  );
});
