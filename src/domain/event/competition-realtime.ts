import { z } from "zod";

const resourceAccessCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
const resourceRealtimeKeySchema = z.union([
  resourceAccessCodeSchema,
  z.string().uuid(),
]);

export const eventCompetitionRealtimeCodeSchema = resourceRealtimeKeySchema;

export const eventCompetitionRealtimeResourceSchema = z
  .object({
    kind: z.enum(["event", "competition"]),
    code: eventCompetitionRealtimeCodeSchema,
  })
  .strict();

export const eventCompetitionRealtimeMutationSchema = z.enum([
  "event.name-updated",
  "event.competition-created",
  "event.competition-reordered",
  "competition.dsl-saved",
  "competition.dsl-applied",
  "competition.entries-saved",
  "competition.started",
  "competition.name-updated",
  "competition.room-advanced",
  "competition.room-updated",
]);

export const eventCompetitionRealtimeEventSchema = z
  .object({
    id: z.string().uuid().optional(),
    resource: eventCompetitionRealtimeResourceSchema,
    revision: z.number().int().positive(),
    mutation: eventCompetitionRealtimeMutationSchema,
  })
  .strict()
  .transform(({ id: _transportId, ...event }) => event);

export const eventCompetitionRealtimeBroadcastEventNames = {
  changed: "event-competition:changed",
} as const;

export type EventCompetitionRealtimeResource = z.infer<
  typeof eventCompetitionRealtimeResourceSchema
>;
export type EventCompetitionRealtimeMutation = z.infer<
  typeof eventCompetitionRealtimeMutationSchema
>;
export type EventCompetitionRealtimeEvent = z.infer<
  typeof eventCompetitionRealtimeEventSchema
>;

export type EventCompetitionRealtimeDiagnosticCode =
  | "auth-session"
  | "auth-anonymous"
  | "realtime-auth"
  | "subscribe"
  | "publish"
  | "payload"
  | "snapshot-refresh"
  | "polling-refresh-success"
  | "polling-refresh-error"
  | "polling-skipped-in-flight"
  | "polling-visibility-paused"
  | "polling-timer-reset-after-success";

export type EventCompetitionRealtimeDiagnostic = {
  code: EventCompetitionRealtimeDiagnosticCode;
  status?: string;
};

export const eventCompetitionPollingPolicy = {
  baseIntervalMs: 10_000,
  maxIntervalMs: 240_000,
  jitterRatio: 0.2,
} as const;

export const eventCompetitionRefreshPolicy = {
  hardFallbackMs: 5_000,
} as const;

export const eventCompetitionRealtimeRetryPolicy = {
  attemptMs: 10_000,
  baseMs: 1_000,
  jitterRatio: 0.2,
  maxDelayMs: 30_000,
  windowMs: 120_000,
} as const;

export function eventCompetitionPollingBackoffMs(errorCount: number) {
  const normalizedErrorCount = Math.max(0, Math.trunc(errorCount));
  return Math.min(
    eventCompetitionPollingPolicy.maxIntervalMs,
    eventCompetitionPollingPolicy.baseIntervalMs * 2 ** normalizedErrorCount,
  );
}

export function eventCompetitionPollingDelayMs(input: {
  errorCount: number;
  random: number;
}) {
  const base = eventCompetitionPollingBackoffMs(input.errorCount);
  const normalizedRandom = Math.min(1, Math.max(0, input.random));
  const jitter =
    1 -
    eventCompetitionPollingPolicy.jitterRatio +
    normalizedRandom * eventCompetitionPollingPolicy.jitterRatio * 2;
  return Math.round(base * jitter);
}

export function eventCompetitionRealtimeRetryDelayMs(input: {
  attempt: number;
  random: number;
}) {
  const attempt = Math.max(0, Math.min(31, Math.trunc(input.attempt)));
  const base = Math.min(
    eventCompetitionRealtimeRetryPolicy.maxDelayMs,
    eventCompetitionRealtimeRetryPolicy.baseMs * 2 ** attempt,
  );
  const normalizedRandom = Math.min(1, Math.max(0, input.random));
  const jitter =
    1 -
    eventCompetitionRealtimeRetryPolicy.jitterRatio +
    normalizedRandom * eventCompetitionRealtimeRetryPolicy.jitterRatio * 2;
  return Math.min(
    eventCompetitionRealtimeRetryPolicy.maxDelayMs,
    Math.round(base * jitter),
  );
}

export type EventCompetitionRealtimeRetrySchedule =
  | { exhausted: true }
  | { delayMs: number; exhausted: false };

export function eventCompetitionRealtimeRetrySchedule(input: {
  attempt: number;
  now: number;
  random: number;
  startedAt: number;
}): EventCompetitionRealtimeRetrySchedule {
  const elapsed = Math.max(0, input.now - input.startedAt);
  const remaining = eventCompetitionRealtimeRetryPolicy.windowMs - elapsed;
  if (remaining <= 0) return { exhausted: true };

  const delayMs = eventCompetitionRealtimeRetryDelayMs(input);
  return delayMs >= remaining
    ? { exhausted: true }
    : { delayMs, exhausted: false };
}

export function eventCompetitionRealtimeTopic(
  resource: EventCompetitionRealtimeResource,
) {
  return `${resource.kind}:${resource.code}`;
}

export function parseEventCompetitionRealtimeResource(value: unknown) {
  return eventCompetitionRealtimeResourceSchema.parse(value);
}

export function parseEventCompetitionRealtimeEvent(value: unknown) {
  return eventCompetitionRealtimeEventSchema.parse(value);
}

export function shouldRefreshEventCompetitionSnapshot(input: {
  event: EventCompetitionRealtimeEvent;
  current: EventCompetitionRealtimeResource & { revision: number };
}) {
  const sameResource =
    input.event.resource.kind === input.current.kind &&
    input.event.resource.code === input.current.code;
  return (
    sameResource &&
    ((input.current.kind === "competition" &&
      input.event.mutation === "competition.room-updated") ||
      input.event.revision > input.current.revision)
  );
}

export function isEventCompetitionSubscribeFailure(status: string) {
  return (
    status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED"
  );
}
