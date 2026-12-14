import assert from "node:assert/strict";
import test from "node:test";
import { isSingleMatchRoom } from "../app/features/room/_room/single-match.ts";

test("대진이 확정된 두 명의 단일 경기만 바로 연다", () => {
  const pair = {
    members: [1, 2],
    matches: [1],
    room: { phase: "league" as const },
  };
  assert.ok(isSingleMatchRoom(pair));
  assert.ok(isSingleMatchRoom({ ...pair, room: { phase: "completed" } }));
  assert.ok(!isSingleMatchRoom({ ...pair, room: { phase: "setup" } }));
  assert.ok(!isSingleMatchRoom({ ...pair, matches: [] }));
  assert.ok(!isSingleMatchRoom({ ...pair, matches: [1, 2] }));
  assert.ok(!isSingleMatchRoom({ ...pair, members: [1, 2, 3] }));
});
