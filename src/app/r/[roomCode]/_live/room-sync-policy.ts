export type RoomRealtimeConnectionState =
  | "connecting"
  | "connected"
  | "retrying"
  | "exhausted";

export const roomSyncPolicy = {
  pollingIntervalMs: 10_000,
  pollingJitterRatio: 0.2,
  pollingPendingReleaseMs: 5_000,
  realtimeAttemptTimeoutMs: 10_000,
  realtimeRetryBaseMs: 1_000,
  realtimeRetryJitterRatio: 0.2,
  realtimeRetryMaxDelayMs: 30_000,
  realtimeRetryWindowMs: 120_000,
} as const;

export function roomPollingDelayMs(random: number) {
  return jitteredDelay(
    roomSyncPolicy.pollingIntervalMs,
    roomSyncPolicy.pollingJitterRatio,
    random,
  );
}

export function roomRealtimeRetryDelayMs(input: {
  attempt: number;
  random: number;
}) {
  const attempt = normalizeAttempt(input.attempt);
  const cappedBase = Math.min(
    roomSyncPolicy.realtimeRetryMaxDelayMs,
    roomSyncPolicy.realtimeRetryBaseMs * 2 ** attempt,
  );
  return Math.min(
    roomSyncPolicy.realtimeRetryMaxDelayMs,
    jitteredDelay(
      cappedBase,
      roomSyncPolicy.realtimeRetryJitterRatio,
      input.random,
    ),
  );
}

export type RoomRealtimeRetrySchedule =
  | { exhausted: true }
  | { delayMs: number; exhausted: false };

export function roomRealtimeRetrySchedule(input: {
  attempt: number;
  now: number;
  random: number;
  startedAt: number;
}): RoomRealtimeRetrySchedule {
  const elapsed = Math.max(0, input.now - input.startedAt);
  const remaining = roomSyncPolicy.realtimeRetryWindowMs - elapsed;
  if (remaining <= 0) return { exhausted: true };

  const delayMs = roomRealtimeRetryDelayMs(input);
  return delayMs >= remaining
    ? { exhausted: true }
    : { delayMs, exhausted: false };
}

export function roomRealtimeConnectionMessage(
  state: RoomRealtimeConnectionState,
) {
  if (state === "retrying") {
    return "연결이 불안정해 업데이트가 늦을 수 있습니다.";
  }
  if (state === "exhausted") {
    return "연결이 불안정해 업데이트가 늦을 수 있습니다. 새로고침해 주세요.";
  }
  return null;
}

function jitteredDelay(baseMs: number, jitterRatio: number, random: number) {
  const normalizedRandom = Math.min(1, Math.max(0, random));
  const jitter = 1 - jitterRatio + normalizedRandom * jitterRatio * 2;
  return Math.round(baseMs * jitter);
}

function normalizeAttempt(attempt: number) {
  if (!Number.isFinite(attempt)) return 0;
  return Math.max(0, Math.min(31, Math.trunc(attempt)));
}
