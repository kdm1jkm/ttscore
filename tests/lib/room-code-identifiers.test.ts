import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  base64UrlToUuidBytes,
  createUuidV7Bytes,
  createUuidV7String,
  isUuidV7Base64Url,
  isUuidV7Bytes,
  isUuidV7String,
  uuidBytesToBase64Url,
} from "../../src/server/ids.ts";

describe("lib / room code identifiers", () => {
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
    assert.equal(isUuidV7Bytes(bytes), true);
  });

  test("room code decoding rejects invalid base64url or non-v7 bytes", () => {
    assert.throws(() => base64UrlToUuidBytes("!!!!!!!!!!!!!!!!!!!!!!"));

    const bytes = createUuidV7Bytes();
    bytes[6] = (bytes[6] & 0x0f) | 0x40;

    assert.throws(() => base64UrlToUuidBytes(uuidBytesToBase64Url(bytes)));
    assert.equal(isUuidV7Base64Url("!!!!!!!!!!!!!!!!!!!!!!"), false);
    assert.equal(isUuidV7Base64Url(uuidBytesToBase64Url(bytes)), false);
  });

  test("uuid string validation only accepts v7 UUIDs", () => {
    assert.equal(isUuidV7String(createUuidV7String()), true);
    assert.equal(isUuidV7String("00000000-0000-4000-8000-000000000000"), false);
  });
});
