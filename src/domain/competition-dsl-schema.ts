import { z } from "zod";
import {
  type CompetitionDslDraftV1,
  type CompetitionDslNodeDraftV1,
  type CompetitionDslNodeV1,
  type CompetitionDslV1,
  competitionDslHandicapFormulas,
  competitionDslLimits,
  competitionDslMatchFormats,
  competitionDslRoomKinds,
} from "./competition-dsl-types.ts";

const nodeKeySchema = z
  .string()
  .min(1)
  .max(competitionDslLimits.maxKeyLength)
  .regex(/^[a-z][a-z0-9-]*$/);
const draftNameSchema = z.string().max(competitionDslLimits.maxStringLength);
const nameSchema = draftNameSchema.min(1);
const nullableMatchFormatSchema = z.enum(competitionDslMatchFormats).nullable();
const nullableHandicapFormulaSchema = z
  .enum(competitionDslHandicapFormulas)
  .nullable();

const draftRoomSettingsSchema = z
  .object({
    kind: z.enum(competitionDslRoomKinds),
    matchFormat: nullableMatchFormatSchema,
    detailedScoreEnabled: z.boolean().nullable(),
    handicap: z
      .object({
        enabled: z.boolean().nullable(),
        formula: nullableHandicapFormulaSchema,
        maxHandicap: z.number().int().min(0).max(10).nullable(),
      })
      .strict(),
  })
  .strict();

const roomSettingsSchema = z
  .object({
    kind: z.enum(competitionDslRoomKinds),
    matchFormat: z.enum(competitionDslMatchFormats),
    detailedScoreEnabled: z.boolean(),
    handicap: z
      .object({
        enabled: z.boolean(),
        formula: z.enum(competitionDslHandicapFormulas),
        maxHandicap: z.number().int().min(0).max(10),
      })
      .strict(),
  })
  .strict();

const allEntriesSourceSchema = z
  .object({
    source: z.object({ kind: z.literal("competition_entries") }).strict(),
    selector: z.object({ kind: z.literal("all") }).strict(),
  })
  .strict();

const draftPartitionSourceSchema = z
  .object({
    source: z.object({ kind: z.literal("competition_entries") }).strict(),
    selector: z
      .object({
        kind: z.literal("balanced_partition"),
        partitionIndex: z
          .number()
          .int()
          .min(0)
          .max(competitionDslLimits.maxNodes - 1)
          .nullable(),
        partitionCount: z
          .number()
          .int()
          .min(2)
          .max(competitionDslLimits.maxNodes)
          .nullable(),
      })
      .strict(),
  })
  .strict();

const partitionSourceSchema = z
  .object({
    source: z.object({ kind: z.literal("competition_entries") }).strict(),
    selector: z
      .object({
        kind: z.literal("balanced_partition"),
        partitionIndex: z
          .number()
          .int()
          .min(0)
          .max(competitionDslLimits.maxNodes - 1),
        partitionCount: z
          .number()
          .int()
          .min(2)
          .max(competitionDslLimits.maxNodes),
      })
      .strict(),
  })
  .strict();

const draftRoomResultSourceSchema = z
  .object({
    source: z
      .object({
        kind: z.literal("room_result"),
        roomKey: nodeKeySchema,
      })
      .strict(),
    selector: z.discriminatedUnion("kind", [
      z
        .object({
          kind: z.literal("rank"),
          positions: z
            .array(z.number().int().min(1).max(competitionDslLimits.maxEntries))
            .max(competitionDslLimits.maxParticipantSources),
        })
        .strict(),
      z.object({ kind: z.literal("winner") }).strict(),
    ]),
  })
  .strict();

const roomResultSourceSchema = z
  .object({
    source: z
      .object({
        kind: z.literal("room_result"),
        roomKey: nodeKeySchema,
      })
      .strict(),
    selector: z.discriminatedUnion("kind", [
      z
        .object({
          kind: z.literal("rank"),
          positions: z
            .array(z.number().int().min(1).max(competitionDslLimits.maxEntries))
            .min(1)
            .max(competitionDslLimits.maxParticipantSources),
        })
        .strict(),
      z.object({ kind: z.literal("winner") }).strict(),
    ]),
  })
  .strict();

const draftParticipantSourceSchema = z.union([
  allEntriesSourceSchema,
  draftPartitionSourceSchema,
  draftRoomResultSourceSchema,
]);
const participantSourceSchema = z.union([
  allEntriesSourceSchema,
  partitionSourceSchema,
  roomResultSourceSchema,
]);

const draftNodeSchema: z.ZodType<CompetitionDslNodeDraftV1> = z.lazy(() =>
  z
    .object({
      key: nodeKeySchema,
      name: draftNameSchema,
      room: draftRoomSettingsSchema,
      participants: z
        .array(draftParticipantSourceSchema)
        .min(1)
        .max(competitionDslLimits.maxParticipantSources),
      children: z.array(draftNodeSchema).max(competitionDslLimits.maxNodes),
    })
    .strict(),
);

const nodeSchema: z.ZodType<CompetitionDslNodeV1> = z.lazy(() =>
  z
    .object({
      key: nodeKeySchema,
      name: nameSchema,
      room: roomSettingsSchema,
      participants: z
        .array(participantSourceSchema)
        .min(1)
        .max(competitionDslLimits.maxParticipantSources),
      children: z.array(nodeSchema).max(competitionDslLimits.maxNodes),
    })
    .strict(),
);

export const competitionDslDraftV1Schema: z.ZodType<CompetitionDslDraftV1> = z
  .object({
    dslVersion: z.literal(1),
    name: draftNameSchema,
    entryLimit: z
      .number()
      .int()
      .min(2)
      .max(competitionDslLimits.maxEntries)
      .nullable(),
    root: draftNodeSchema,
  })
  .strict();

export const competitionDslV1Schema: z.ZodType<CompetitionDslV1> = z
  .object({
    dslVersion: z.literal(1),
    name: nameSchema,
    entryLimit: z.number().int().min(2).max(competitionDslLimits.maxEntries),
    root: nodeSchema,
  })
  .strict();
