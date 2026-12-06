import {
  eventCompetitionSummarySchema,
  eventSnapshotSchema,
} from "@ttscore/domain/event/types";
import { z } from "zod";
import {
  accessCodeSchema,
  accessModeSchema,
  resourceIdSchema,
  resourceNameSchema,
  revisionSchema,
} from "../primitives.ts";

export { eventCompetitionSummarySchema, eventSnapshotSchema };

export const createEventBodySchema = z
  .object({ name: resourceNameSchema })
  .strict();

export const createEventResponseSchema = z
  .object({
    editCode: accessCodeSchema,
    viewCode: accessCodeSchema,
    eventId: resourceIdSchema,
  })
  .strict();

export const eventPageModelSchema = z
  .object({
    access: accessModeSchema,
    code: accessCodeSchema,
    realtimeKey: resourceIdSchema,
    viewCode: accessCodeSchema,
    snapshot: eventSnapshotSchema,
  })
  .strict();

export const updateEventNameBodySchema = z
  .object({ expectedRevision: revisionSchema, name: resourceNameSchema })
  .strict();

export const reorderEventCompetitionBodySchema = z
  .object({
    expectedRevision: revisionSchema,
    competitionId: resourceIdSchema,
    order: z.number().int().min(0).max(511),
  })
  .strict();

export const createEventCompetitionBodySchema = z
  .object({ name: resourceNameSchema })
  .strict();

export const createEventCompetitionResponseSchema = z
  .object({
    editCode: accessCodeSchema,
    viewCode: accessCodeSchema,
    competitionId: resourceIdSchema,
    eventRevision: revisionSchema,
  })
  .strict();

export const revisionResponseSchema = z
  .object({ revision: revisionSchema })
  .strict();

export type EventPageModel = z.infer<typeof eventPageModelSchema>;
