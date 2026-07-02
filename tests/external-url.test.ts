import assert from "node:assert/strict";
import test from "node:test";
import {
  buildExternalUrl,
  normalizeExternalUrlPrefix,
} from "../src/server/external-url.ts";

function restoreEnv(value: string | undefined) {
  if (value === undefined) {
    delete process.env.TTSCORE_EXTERNAL_URL;
    return;
  }

  process.env.TTSCORE_EXTERNAL_URL = value;
}

test("normalizes external URL prefix without trailing slashes", () => {
  assert.equal(
    normalizeExternalUrlPrefix(" https://play.example.com/// "),
    "https://play.example.com",
  );
});

test("ignores unsafe external URL prefixes", () => {
  assert.equal(normalizeExternalUrlPrefix("javascript:alert(1)"), "");
  assert.equal(normalizeExternalUrlPrefix("not a url"), "");
});

test("builds absolute external URLs when prefix is configured", () => {
  const previous = process.env.TTSCORE_EXTERNAL_URL;
  process.env.TTSCORE_EXTERNAL_URL = "https://play.example.com/ttscore/";

  try {
    assert.equal(
      buildExternalUrl("/r/room-code"),
      "https://play.example.com/ttscore/r/room-code",
    );
  } finally {
    restoreEnv(previous);
  }
});

test("builds relative URLs when external prefix is unset", () => {
  const previous = process.env.TTSCORE_EXTERNAL_URL;
  delete process.env.TTSCORE_EXTERNAL_URL;

  try {
    assert.equal(buildExternalUrl("r/room-code"), "/r/room-code");
  } finally {
    restoreEnv(previous);
  }
});
