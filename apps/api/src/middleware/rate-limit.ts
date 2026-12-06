import type { ApiError } from "@ttscore/protocol/errors";
import type { Context, MiddlewareHandler } from "hono";

const hourMs = 60 * 60 * 1000;
const tenMinutesMs = 10 * 60 * 1000;
const maximumKeyLength = 256;

export type RateLimitRule = { max: number; windowMs: number };

/** 기존 Next.js 서버 액션과 같은 scope·한도. */
export const defaultRateLimits = {
  "room:create": { max: 20, windowMs: hourMs },
  "resource:create": { max: 20, windowMs: hourMs },
  "resource:event-create": { max: 120, windowMs: tenMinutesMs },
  "resource:event-write": { max: 120, windowMs: tenMinutesMs },
  "resource:competition-name": { max: 120, windowMs: tenMinutesMs },
  "resource:competition-dsl": { max: 120, windowMs: tenMinutesMs },
  "resource:competition-compile": { max: 120, windowMs: tenMinutesMs },
  "resource:competition-entries": { max: 120, windowMs: tenMinutesMs },
  "resource:competition-start": { max: 120, windowMs: tenMinutesMs },
  "resource:competition-advance": { max: 120, windowMs: tenMinutesMs },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitScope = keyof typeof defaultRateLimits;

export type RateLimiterOptions = {
  /** false면 모든 요청을 통과시킨다(테스트용). 기본 true. */
  enabled?: boolean;
  trustProxy?: boolean;
  limits?: Partial<Record<RateLimitScope, RateLimitRule>>;
  now?: () => number;
};

export type RateLimiter = {
  /** 허용되면 null, 초과면 다시 시도할 수 있을 때까지 남은 ms. */
  consume(scope: RateLimitScope, key: string): number | null;
  /** route 미들웨어. key를 주지 않으면 클라이언트 IP를 쓴다. */
  middleware(
    scope: RateLimitScope,
    key?: (c: Context) => string | undefined,
  ): MiddlewareHandler;
  clientKey(headers: Headers): string;
  reset(): void;
};

/** 프로세스 메모리 sliding-window 제한기. 단일 인스턴스 배포를 전제로 한다. */
export function createRateLimiter(
  options: RateLimiterOptions = {},
): RateLimiter {
  const enabled = options.enabled ?? true;
  const now = options.now ?? Date.now;
  const limits = { ...defaultRateLimits, ...options.limits };
  const buckets = new Map<string, number[]>();
  let lastSweep = now();

  function sweep(current: number) {
    if (current - lastSweep < 60_000) return;
    lastSweep = current;
    const longest = Math.max(...Object.values(limits).map((r) => r.windowMs));
    for (const [key, hits] of buckets) {
      if (hits.length === 0 || current - hits[hits.length - 1] >= longest) {
        buckets.delete(key);
      }
    }
  }

  function consume(scope: RateLimitScope, key: string) {
    if (!enabled) return null;
    const rule = limits[scope];
    const current = now();
    sweep(current);
    const bucketKey = `${scope}:${key.slice(0, maximumKeyLength)}`;
    const hits = (buckets.get(bucketKey) ?? []).filter(
      (time) => current - time < rule.windowMs,
    );
    if (hits.length >= rule.max) {
      buckets.set(bucketKey, hits);
      return Math.max(1, hits[0] + rule.windowMs - current);
    }
    hits.push(current);
    buckets.set(bucketKey, hits);
    return null;
  }

  function clientKey(headers: Headers) {
    if (!options.trustProxy) return "direct";
    const forwardedFor = headers.get("x-forwarded-for");
    if (forwardedFor) return forwardedFor.split(",")[0]?.trim() || "unknown";
    return (
      headers.get("x-real-ip") ?? headers.get("cf-connecting-ip") ?? "unknown"
    );
  }

  return {
    consume,
    clientKey,
    middleware(scope, key) {
      return async (c, next) => {
        const retryAfterMs = consume(
          scope,
          key?.(c) ?? clientKey(c.req.raw.headers),
        );
        if (retryAfterMs !== null) {
          c.header("Retry-After", String(Math.ceil(retryAfterMs / 1000)));
          const body: ApiError = {
            error: {
              code: "rate_limited",
              message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
            },
          };
          return c.json(body, 429);
        }
        await next();
      };
    },
    reset() {
      buckets.clear();
    },
  };
}
