import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

const minuteMs = 60 * 1000;
export const sessionIdleMs = 60 * minuteMs;
export const sessionAbsoluteMs = 12 * 60 * minuteMs;
export const maximumSessions = 16;

export type AdminSessionStoreOptions = {
  now?: () => number;
  idleMs?: number;
  absoluteMs?: number;
  maxSessions?: number;
};

type SessionRecord = { createdAt: number; lastSeenAt: number };

export type AdminSessionStore = {
  /** 새 세션을 만들고 쿠키에 담을 ID와 절대 만료 시각을 돌려준다. */
  create(): { id: string; expiresAt: number };
  /** 유효하면 마지막 사용 시각을 갱신하고 절대 만료 시각을 돌려준다. */
  touch(id: string | undefined): { expiresAt: number } | null;
  revoke(id: string | undefined): void;
  /** 모든 세션을 끝낸다. 비밀번호를 바꿀 때 쓴다. */
  revokeAll(): void;
  readonly size: number;
};

/**
 * 관리 세션을 api 프로세스 메모리에 둔다. 세션 ID 원문은 저장하지 않고 sha256만 보관한다.
 * 재시작(ADMIN_TOKEN 교체 포함)하면 모든 세션이 사라진다.
 * 세션 ID에 다른 상태(등록 티켓 등)를 묶을 때는 `sessionKeyOf`로 같은 해시를 쓴다.
 */
export function createAdminSessionStore(
  options: AdminSessionStoreOptions = {},
): AdminSessionStore {
  const now = options.now ?? Date.now;
  const idleMs = options.idleMs ?? sessionIdleMs;
  const absoluteMs = options.absoluteMs ?? sessionAbsoluteMs;
  const maxSessions = options.maxSessions ?? maximumSessions;
  const sessions = new Map<string, SessionRecord>();

  function expired(record: SessionRecord, current: number) {
    return (
      current - record.lastSeenAt >= idleMs ||
      current - record.createdAt >= absoluteMs
    );
  }

  function sweep(current: number) {
    for (const [key, record] of sessions) {
      if (expired(record, current)) sessions.delete(key);
    }
  }

  return {
    create() {
      const current = now();
      sweep(current);
      while (sessions.size >= maxSessions) {
        let oldestKey: string | undefined;
        let oldestSeen = Number.POSITIVE_INFINITY;
        for (const [key, record] of sessions) {
          if (record.lastSeenAt < oldestSeen) {
            oldestSeen = record.lastSeenAt;
            oldestKey = key;
          }
        }
        if (oldestKey === undefined) break;
        sessions.delete(oldestKey);
      }
      const id = randomBytes(32).toString("base64url");
      sessions.set(hashId(id), { createdAt: current, lastSeenAt: current });
      return { id, expiresAt: current + absoluteMs };
    },
    touch(id) {
      if (!id) return null;
      const key = hashId(id);
      const record = sessions.get(key);
      if (!record) return null;
      const current = now();
      if (expired(record, current)) {
        sessions.delete(key);
        return null;
      }
      record.lastSeenAt = current;
      return { expiresAt: record.createdAt + absoluteMs };
    },
    revoke(id) {
      if (id) sessions.delete(hashId(id));
    },
    revokeAll() {
      sessions.clear();
    },
    get size() {
      return sessions.size;
    },
  };
}

function hashId(id: string) {
  return createHash("sha256").update(id, "utf8").digest("hex");
}

export const sessionKeyOf = hashId;

/**
 * 운영 환경은 `__Host-ttscore-admin`(Secure, Path=/, Domain 없음)을 쓴다.
 * 로컬 HTTP 개발에서는 Secure 쿠키를 쓸 수 없으므로 접두사 없이 쓴다.
 */
const cookieName = "ttscore-admin";

function secureCookies(nodeEnv: string) {
  return nodeEnv === "production";
}

export function readSessionCookie(c: Context, nodeEnv: string) {
  return secureCookies(nodeEnv)
    ? getCookie(c, cookieName, "host")
    : getCookie(c, cookieName);
}

export function writeSessionCookie(c: Context, nodeEnv: string, id: string) {
  const common = {
    httpOnly: true,
    sameSite: "Strict" as const,
    path: "/",
    maxAge: Math.floor(sessionAbsoluteMs / 1000),
  };
  if (secureCookies(nodeEnv)) {
    setCookie(c, cookieName, id, { ...common, secure: true, prefix: "host" });
  } else {
    setCookie(c, cookieName, id, common);
  }
}

export function clearSessionCookie(c: Context, nodeEnv: string) {
  if (secureCookies(nodeEnv)) {
    deleteCookie(c, cookieName, {
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Strict",
      prefix: "host",
    });
  } else {
    deleteCookie(c, cookieName, {
      path: "/",
      httpOnly: true,
      sameSite: "Strict",
    });
  }
}
