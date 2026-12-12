import { randomBytes } from "node:crypto";

const minuteMs = 60 * 1000;

export type EnrollmentPurpose = "setup" | "reenroll";

type Pending = {
  purpose: EnrollmentPurpose;
  secret: Buffer;
  /** 재등록이면 티켓을 받은 세션. 다른 세션에서는 쓸 수 없다. */
  sessionKey: string | null;
  expiresAt: number;
};

export type EnrollmentStore = {
  issue(input: {
    purpose: EnrollmentPurpose;
    secret: Buffer;
    sessionKey?: string;
  }): string;
  /** 유효한 티켓이면 새 비밀 값을 돌려준다. 확인 코드가 틀려도 티켓은 남는다. */
  find(
    ticket: string,
    purpose: EnrollmentPurpose,
    sessionKey?: string,
  ): Buffer | null;
  consume(ticket: string): void;
};

/**
 * 아직 확인되지 않은 새 인증 앱 비밀 값을 메모리에 잠깐 둔다. 확인 전에는 아무것도
 * 저장하지 않으므로 등록을 마치지 않고 떠나면 그대로 사라진다.
 */
export function createEnrollmentStore(
  options: { now?: () => number; ttlMs?: number; maxPending?: number } = {},
): EnrollmentStore {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? 10 * minuteMs;
  const maxPending = options.maxPending ?? 8;
  const pending = new Map<string, Pending>();

  function sweep(current: number) {
    for (const [ticket, entry] of pending) {
      if (entry.expiresAt <= current) pending.delete(ticket);
    }
  }

  return {
    issue({ purpose, secret, sessionKey }) {
      const current = now();
      sweep(current);
      while (pending.size >= maxPending) {
        const oldest = pending.keys().next();
        if (oldest.done) break;
        pending.delete(oldest.value);
      }
      const ticket = randomBytes(32).toString("base64url");
      pending.set(ticket, {
        purpose,
        secret,
        sessionKey: sessionKey ?? null,
        expiresAt: current + ttlMs,
      });
      return ticket;
    },
    find(ticket, purpose, sessionKey) {
      const entry = pending.get(ticket);
      if (!entry) return null;
      if (entry.expiresAt <= now()) {
        pending.delete(ticket);
        return null;
      }
      if (entry.purpose !== purpose) return null;
      if ((entry.sessionKey ?? undefined) !== sessionKey) return null;
      return entry.secret;
    },
    consume(ticket) {
      pending.delete(ticket);
    },
  };
}
