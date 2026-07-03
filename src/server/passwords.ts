import "server-only";

import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createOpaqueId } from "./ids";

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = createOpaqueId().replaceAll("-", "");
  const key = (await scryptAsync(password, salt, 64)) as Buffer;

  return `scrypt:64:${salt}:${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [scheme, keyLengthText, salt, hash] = storedHash.split(":");

  if (scheme !== "scrypt" || !keyLengthText || !salt || !hash) {
    return false;
  }

  const keyLength = Number.parseInt(keyLengthText, 10);
  const expected = Buffer.from(hash, "base64url");
  const actual = (await scryptAsync(password, salt, keyLength)) as Buffer;

  if (expected.length !== actual.length) {
    return false;
  }

  return timingSafeEqual(expected, actual);
}
