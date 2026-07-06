import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedOrigin, originHostFromUrl } from "../src/server/origin.ts";

test("allows websocket origins from request host", () => {
  assert.equal(isAllowedOrigin(undefined, "localhost:3000"), true);
  assert.equal(
    isAllowedOrigin("http://localhost:3000", "localhost:3000"),
    true,
  );
  assert.equal(
    isAllowedOrigin("https://evil.example.com", "localhost:3000"),
    false,
  );
});

test("extracts websocket origin hosts from valid URLs only", () => {
  assert.equal(
    originHostFromUrl(" https://play.example.com/path "),
    "play.example.com",
  );
  assert.equal(originHostFromUrl("not a url"), "");
  assert.equal(originHostFromUrl(""), "");
});
