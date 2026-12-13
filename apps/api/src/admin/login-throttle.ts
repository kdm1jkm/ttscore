const minuteMs = 60 * 1000;
const maximumKeyLength = 256;
/** 출처를 바꿔 가며 실패를 쌓아도 메모리가 끝없이 늘지 않게 한다. */
export const maximumThrottleEntries = 10_000;

export type LoginThrottleOptions = {
  now?: () => number;
  maxFailures?: number;
  windowMs?: number;
  lockMs?: number;
  maxEntries?: number;
};

type Entry = { failures: number[]; lockedUntil: number | null };

export type LoginThrottle = {
  /** 잠겨 있으면 풀릴 때까지 남은 ms, 아니면 null. 잠금 중 시도는 실패로 세지 않는다. */
  lockedFor(key: string): number | null;
  /** 실패를 기록한다. 이번 실패로 잠기면 잠금 시간(ms)을 돌려준다. */
  recordFailure(key: string): number | null;
  recordSuccess(key: string): void;
  readonly size: number;
};

/**
 * 요청 출처별 인증 실패 잠금. 창(window) 안에 maxFailures번 실패하면 lockMs 동안 잠근다.
 * 잠금은 시간이 지나면 저절로 풀려 공격자가 운영자를 영구히 막지 못한다.
 */
export function createLoginThrottle(
  options: LoginThrottleOptions = {},
): LoginThrottle {
  const now = options.now ?? Date.now;
  const maxFailures = options.maxFailures ?? 5;
  const windowMs = options.windowMs ?? 15 * minuteMs;
  const lockMs = options.lockMs ?? 15 * minuteMs;
  const maxEntries = options.maxEntries ?? maximumThrottleEntries;
  const entries = new Map<string, Entry>();
  let lastSweep = now();

  function sweep(current: number) {
    if (current - lastSweep < minuteMs) return;
    lastSweep = current;
    for (const [key, entry] of entries) {
      const locked = entry.lockedUntil !== null && entry.lockedUntil > current;
      const recent = entry.failures.some((time) => current - time < windowMs);
      if (!locked && !recent) entries.delete(key);
    }
  }

  function normalize(key: string) {
    return key.slice(0, maximumKeyLength);
  }

  function lockedFor(rawKey: string) {
    const current = now();
    sweep(current);
    const entry = entries.get(normalize(rawKey));
    if (!entry?.lockedUntil) return null;
    if (entry.lockedUntil <= current) {
      entries.delete(normalize(rawKey));
      return null;
    }
    return entry.lockedUntil - current;
  }

  return {
    lockedFor,
    recordFailure(rawKey) {
      const key = normalize(rawKey);
      const current = now();
      let entry = entries.get(key);
      if (!entry) {
        sweep(current);
        // Map은 넣은 순서를 지키므로 맨 앞이 가장 먼저 들어온 출처다.
        while (entries.size >= maxEntries) {
          const oldest = entries.keys().next();
          if (oldest.done) break;
          entries.delete(oldest.value);
        }
        entry = { failures: [], lockedUntil: null };
      }
      entry.failures = entry.failures.filter(
        (time) => current - time < windowMs,
      );
      entry.failures.push(current);
      if (entry.failures.length >= maxFailures) {
        entry.failures = [];
        entry.lockedUntil = current + lockMs;
        entries.set(key, entry);
        return lockMs;
      }
      entries.set(key, entry);
      return null;
    },
    recordSuccess(rawKey) {
      entries.delete(normalize(rawKey));
    },
    get size() {
      return entries.size;
    },
  };
}
