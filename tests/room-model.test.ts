import assert from "node:assert/strict";
import test from "node:test";
import { roomNameOrDefault } from "../src/server/room-model.ts";

test("room name falls back to timestamp default when blank", () => {
  const date = new Date("2026-07-06T12:34:00+09:00");

  assert.equal(roomNameOrDefault("  ", date), "시합: 07/06 12:34");
  assert.equal(roomNameOrDefault("  클럽전  ", date), "클럽전");
});
