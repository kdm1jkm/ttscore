import { randomBytes } from "node:crypto";

const uuidV7StringPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uuidBase64UrlPattern = /^[A-Za-z0-9_-]{22}$/;

export function createUuidV7Bytes(date = new Date()) {
  const bytes = randomBytes(16);
  const timestamp = BigInt(date.getTime());

  bytes[0] = Number((timestamp >> 40n) & 0xffn);
  bytes[1] = Number((timestamp >> 32n) & 0xffn);
  bytes[2] = Number((timestamp >> 24n) & 0xffn);
  bytes[3] = Number((timestamp >> 16n) & 0xffn);
  bytes[4] = Number((timestamp >> 8n) & 0xffn);
  bytes[5] = Number(timestamp & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  return bytes;
}

export function uuidBytesToBase64Url(bytes: Uint8Array) {
  return Buffer.from(bytes)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function base64UrlToUuidBytes(value: string) {
  if (!uuidBase64UrlPattern.test(value)) {
    throw new Error("Room code must be 22 base64url UUID characters.");
  }

  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );
  const bytes = Buffer.from(padded, "base64");

  if (!isUuidV7Bytes(bytes)) {
    throw new Error("Room code must decode to UUIDv7 bytes.");
  }

  return bytes;
}

export function isUuidV7Base64Url(value: string) {
  try {
    base64UrlToUuidBytes(value);
    return true;
  } catch {
    return false;
  }
}

export function uuidBytesToString(bytes: Uint8Array) {
  const hex = Buffer.from(bytes).toString("hex");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function createUuidV7String() {
  return uuidBytesToString(createUuidV7Bytes());
}

/** 22자 base64url UUIDv7 접근 코드(edit/view)를 만든다. */
export function createAccessCode() {
  return uuidBytesToBase64Url(createUuidV7Bytes());
}

export function isUuidV7String(value: string) {
  return uuidV7StringPattern.test(value);
}

export function isUuidV7Bytes(bytes: Uint8Array) {
  return (
    bytes.length === 16 &&
    (bytes[6] & 0xf0) === 0x70 &&
    (bytes[8] & 0xc0) === 0x80
  );
}
