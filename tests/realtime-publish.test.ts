import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/server/data/realtime.ts", "utf8");

test("server realtime joins a private channel before broadcasting", () => {
  const subscribeIndex = source.indexOf("await subscribeChannel(channel)");
  const sendIndex = source.indexOf("await channel.send(");

  assert.ok(subscribeIndex >= 0);
  assert.ok(sendIndex > subscribeIndex);
});
