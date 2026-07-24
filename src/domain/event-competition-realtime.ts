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
  | "snapshot-refresh";

export type EventCompetitionRealtimeDiagnostic = {
  code: EventCompetitionRealtimeDiagnosticCode;
  status?: string;
};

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
  return (
    input.event.resource.kind === input.current.kind &&
    input.event.resource.code === input.current.code &&
    input.event.revision > input.current.revision
  );
}

export function isEventCompetitionSubscribeFailure(status: string) {
  return (
    status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED"
  );
}
