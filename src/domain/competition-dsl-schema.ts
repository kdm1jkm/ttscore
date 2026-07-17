import { z } from "zod";
import {
  type CompetitionDslDraftV1,
  type CompetitionDslNodeDraftV1,
  type CompetitionDslNodeV1,
  type CompetitionDslV1,
  competitionDslLimits,
  competitionDslRoomKinds,
} from "./competition-dsl-types.ts";

const nodeKeySchema = z
  .string()
  .min(1)
  .max(competitionDslLimits.maxKeyLength)
  .regex(/^[a-z][a-z0-9-]*$/);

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
            .array(z.number().int().min(1).max(competitionDslLimits.maxRank))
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
            .array(z.number().int().min(1).max(competitionDslLimits.maxRank))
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
      kind: z.enum(competitionDslRoomKinds),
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
      kind: z.enum(competitionDslRoomKinds),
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
    root: draftNodeSchema,
  })
  .strict();

export const competitionDslV1Schema: z.ZodType<CompetitionDslV1> = z
  .object({
    dslVersion: z.literal(1),
    root: nodeSchema,
  })
  .strict();
