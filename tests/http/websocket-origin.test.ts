import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isAllowedOrigin } from "../../src/server/origin.ts";

describe("http / websocket origin", () => {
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

  test("validates websocket origin URLs before host comparison", () => {
    assert.equal(
      isAllowedOrigin(" https://play.example.com/path ", "play.example.com"),
      true,
    );
    assert.equal(isAllowedOrigin("not a url", "play.example.com"), false);
    assert.equal(isAllowedOrigin("", "play.example.com"), true);
  });
});
