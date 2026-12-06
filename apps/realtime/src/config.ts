export type RealtimeConfig = {
  port: number;
  host: string;
  apiInternalUrl: string;
  internalToken: string | undefined;
  /** 이 개수만큼 delta를 보낸 뒤 주기적 keyframe을 보낸다. */
  keyframeEvery: number;
  /** 연결이 모두 끊긴 actor를 내리기까지 기다리는 시간. */
  actorIdleTtlMs: number;
  liveFlushDebounceMs: number;
  liveFlushMaxWaitMs: number;
  liveFlushSafetyMs: number;
  /** true면 X-Forwarded-For 첫 주소를 IP 제한 키로 쓴다. */
  trustProxy: boolean;
};

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
): RealtimeConfig {
  return {
    port: nonNegativeInt(env.PORT, 8081),
    host: env.HOST ?? "0.0.0.0",
    apiInternalUrl: env.API_INTERNAL_URL ?? "http://127.0.0.1:8080",
    internalToken:
      env.INTERNAL_TOKEN && env.INTERNAL_TOKEN.length > 0
        ? env.INTERNAL_TOKEN
        : undefined,
    keyframeEvery: positiveInt(env.KEYFRAME_EVERY, 100),
    actorIdleTtlMs: positiveInt(env.ACTOR_IDLE_TTL_MS, 60_000),
    liveFlushDebounceMs: positiveInt(env.LIVE_FLUSH_DEBOUNCE_MS, 500),
    liveFlushMaxWaitMs: positiveInt(env.LIVE_FLUSH_MAX_WAIT_MS, 2000),
    liveFlushSafetyMs: positiveInt(env.LIVE_FLUSH_SAFETY_MS, 30_000),
    trustProxy: env.TRUST_PROXY === "true",
  };
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function nonNegativeInt(value: string | undefined, fallback: number) {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}
