import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { roomShareUrlAtOrigin } from "../../src/app/r/[roomCode]/_room/share-url.ts";

describe("ui / room share url", () => {
  test("uses the current HTTPS origin for an absolute share URL", () => {
    assert.equal(
      roomShareUrlAtOrigin(
        "http://internal.example/r/edit-code?mode=edit#share",
        "https://play.example.com",
      ),
      "https://play.example.com/r/edit-code?mode=edit#share",
    );
  });

  test("uses the current HTTP origin and preserves a non-default port", () => {
    assert.equal(
      roomShareUrlAtOrigin("/r/view-code?mode=view", "http://localhost:3000"),
      "http://localhost:3000/r/view-code?mode=view",
    );
  });

  test("preserves the share path, query, and hash", () => {
    assert.equal(
      roomShareUrlAtOrigin(
        "https://internal.example/r/code?tab=matches#summary",
        "http://play.example.com:8080",
      ),
      "http://play.example.com:8080/r/code?tab=matches#summary",
    );
  });
});
