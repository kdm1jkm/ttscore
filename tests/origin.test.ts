import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedOrigin } from "../src/server/origin.ts";

test("allows websocket origins from request host or external URL", () => {
  assert.equal(isAllowedOrigin(undefined, "localhost:3000"), true);
  assert.equal(
    isAllowedOrigin("http://localhost:3000", "localhost:3000"),
    true,
  );
  assert.equal(
    isAllowedOrigin(
      "https://play.example.com",
      "internal:3000",
      "https://play.example.com/app",
    ),
    true,
  );
  assert.equal(
    isAllowedOrigin("https://evil.example.com", "localhost:3000"),
    false,
  );
});
