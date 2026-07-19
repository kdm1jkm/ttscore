import { z } from "zod";
import { eventCompetitionSummarySchema } from "./event-types.ts";
import { resourceIdSchema } from "./resource-ownership.ts";

const eventChangeSchemas = [
  z
    .object({
      kind: z.literal("event.name-updated"),
      name: z.string().trim().min(1).max(80),
    })
    .strict(),
  z
    .object({
      kind: z.literal("event.competition-added"),
      competitionId: resourceIdSchema,
      order: z.number().int().min(0).max(511),
    })
    .strict(),
  z
    .object({
      kind: z.literal("event.competition-order-updated"),
      competitionId: resourceIdSchema,
      order: z.number().int().min(0).max(511),
    })
    .strict(),
  z
    .object({
      kind: z.literal("event.competition-summary-updated"),
      competitionId: resourceIdSchema,
      competitionRevision: z.number().int().min(1),
      summary: eventCompetitionSummarySchema,
    })
    .strict(),
] as const;

export const eventChangeSchema = z.discriminatedUnion("kind", [
  ...eventChangeSchemas,
]);

export type EventChange = z.infer<typeof eventChangeSchema>;

export function parseEventChange(value: unknown): EventChange {
  return eventChangeSchema.parse(value);
}
