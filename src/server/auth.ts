import "server-only";

import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { getDb, getOne, normalizeEmail, nowIso } from "./db";
import { createOpaqueId } from "./ids";

const scryptAsync = promisify(scrypt);
const sessionCookieName = "ttscore_session";
const sessionDays = 30;

export type User = {
  id: string;
  email: string;
  display_name: string;
  created_at: string;
};

type SessionRow = {
  id: string;
  user_id: string;
  expires_at: string;
};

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

export async function createSession(userId: string) {
  const id = createOpaqueId();
  const expiresAt = new Date(Date.now() + sessionDays * 24 * 60 * 60 * 1000);

  getDb()
    .prepare(
      "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    )
    .run(id, userId, expiresAt.toISOString(), nowIso());

  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, id, {
    expires: expiresAt,
    httpOnly: true,
    path: "/",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(sessionCookieName)?.value;

  if (sessionId) {
    getDb().prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
  }

  cookieStore.delete(sessionCookieName);
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(sessionCookieName)?.value;

  if (!sessionId) {
    return null;
  }

  const session = getOne<SessionRow>(
    "SELECT id, user_id, expires_at FROM sessions WHERE id = ?",
    sessionId,
  );

  if (!session || new Date(session.expires_at).getTime() <= Date.now()) {
    getDb().prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
    return null;
  }

  return (
    getOne<User>(
      "SELECT id, email, display_name, created_at FROM users WHERE id = ?",
      session.user_id,
    ) ?? null
  );
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Authentication required.");
  }

  return user;
}

export function findUserWithPassword(email: string) {
  return getOne<User & { password_hash: string }>(
    "SELECT id, email, display_name, password_hash, created_at FROM users WHERE email = ?",
    normalizeEmail(email),
  );
}
