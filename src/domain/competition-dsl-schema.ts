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

const slotsSchema = z.number().int().min(2).max(competitionDslLimits.maxSlots);

const draftSlotsSchema = slotsSchema.nullable();
const draftRepeatSchema = z
  .number()
  .int()
  .min(2)
  .max(competitionDslLimits.maxRepeat)
  .nullable()
  .optional();
const repeatSchema = z
  .number()
  .int()
  .min(2)
  .max(competitionDslLimits.maxRepeat)
  .optional();

const repeatIndexSchema = z
  .object({ kind: z.literal("repeat_index") })
  .strict();

const draftPartitionIndexSchema = z
  .union([
    z
      .number()
      .int()
      .min(0)
      .max(competitionDslLimits.maxRepeat - 1),
    repeatIndexSchema,
  ])
  .nullable();

const partitionIndexSchema = z.union([
  z
    .number()
    .int()
    .min(0)
    .max(competitionDslLimits.maxRepeat - 1),
  repeatIndexSchema,
]);

const partitionCountSchema = z
  .number()
  .int()
  .min(2)
  .max(competitionDslLimits.maxRepeat);
const partitionSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(competitionDslLimits.maxSlots);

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
        partitionIndex: draftPartitionIndexSchema,
        partitionCount: partitionCountSchema.nullable(),
        partitionSize: partitionSizeSchema.nullable(),
        emptyPolicy: z.enum(["allow", "reject"]).nullable(),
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
        partitionIndex: partitionIndexSchema,
        partitionCount: partitionCountSchema,
        partitionSize: partitionSizeSchema,
        emptyPolicy: z.enum(["allow", "reject"]),
      })
      .strict(),
  })
  .strict();

const draftRankSelectorSchema = z
  .object({
    kind: z.literal("rank"),
    positions: z
      .array(z.number().int().min(1).max(competitionDslLimits.maxRank))
      .max(competitionDslLimits.maxParticipantSources),
  })
  .strict();

const rankSelectorSchema = z
  .object({
    kind: z.literal("rank"),
    positions: z
      .array(z.number().int().min(1).max(competitionDslLimits.maxRank))
      .min(1)
      .max(competitionDslLimits.maxParticipantSources),
  })
  .strict();

const draftRankPerRepeatSelectorSchema = z
  .object({
    kind: z.literal("rank_per_repeat"),
    positions: z
      .array(z.number().int().min(1).max(competitionDslLimits.maxRank))
      .max(competitionDslLimits.maxParticipantSources),
  })
  .strict();

const rankPerRepeatSelectorSchema = z
  .object({
    kind: z.literal("rank_per_repeat"),
    positions: z
      .array(z.number().int().min(1).max(competitionDslLimits.maxRank))
      .min(1)
      .max(competitionDslLimits.maxParticipantSources),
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
      draftRankSelectorSchema,
      draftRankPerRepeatSelectorSchema,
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
      rankSelectorSchema,
      rankPerRepeatSelectorSchema,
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
      slots: draftSlotsSchema,
      repeat: draftRepeatSchema,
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
      slots: slotsSchema,
      repeat: repeatSchema,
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
