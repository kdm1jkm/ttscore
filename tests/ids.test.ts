import assert from "node:assert/strict";
import test from "node:test";
import {
  base64UrlToUuidBytes,
  createUuidV7Bytes,
  uuidBytesToBase64Url,
} from "../src/server/ids.ts";

test("uuidv7 bytes round trip through base64url room code", () => {
  const bytes = createUuidV7Bytes(new Date("2026-07-03T00:00:00.000Z"));
  const code = uuidBytesToBase64Url(bytes);
  const decoded = base64UrlToUuidBytes(code);

  assert.equal(code.length, 22);
  assert.deepEqual([...decoded], [...bytes]);
});

test("uuidv7 sets version and variant bits", () => {
  const bytes = createUuidV7Bytes();

  assert.equal(bytes[6] >> 4, 0x7);
  assert.equal(bytes[8] >> 6, 0x2);
});
