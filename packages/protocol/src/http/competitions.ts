import { competitionDslLimits } from "@ttscore/domain/competition/dsl/types";
import { roomPhaseSchema } from "@ttscore/domain/room/document";
import { z } from "zod";
import {
  accessCodeSchema,
  accessModeSchema,
  resourceIdSchema,
  resourceNameSchema,
  revisionSchema,
} from "../primitives.ts";

const utf8 = new TextEncoder();

export const competitionStatusSchema = z.enum([
  "draft",
  "compiled",
  "running",
  "completed",
]);

export const createCompetitionBodySchema = z
  .object({ name: resourceNameSchema })
  .strict();

export const createCompetitionResponseSchema = z
  .object({
    editCode: accessCodeSchema,
    viewCode: accessCodeSchema,
    competitionId: resourceIdSchema,
  })
  .strict();

export const competitionNodeSummarySchema = z
  .object({
    nodeKey: z.string().min(1).max(40),
    parentKey: z.string().min(1).max(40).nullable(),
    depth: z.number().int().min(1).max(8),
    kind: z.enum(["round_robin", "single_elimination"]),
    slots: z.number().int().min(2).max(512),
    status: z.enum(["pending", "room_created", "completed"]),
    /** 경기방 읽기 코드. 경기방이 아직 없으면 null. */
    roomCode: accessCodeSchema.nullable(),
    /** 대회 편집 권한일 때만 포함하는 경기방 편집 코드. */
    roomEditCode: accessCodeSchema.nullable().optional(),
    roomPhase: roomPhaseSchema.nullable(),
  })
  .strict();

export const competitionPageModelSchema = z
  .object({
    access: accessModeSchema,
    code: accessCodeSchema,
    realtimeKey: resourceIdSchema,
    viewCode: accessCodeSchema,
    revision: revisionSchema,
    name: resourceNameSchema,
    status: competitionStatusSchema,
    dslText: z.string(),
    entriesText: z.string(),
    parentEvent: z
      .object({ name: resourceNameSchema, viewCode: accessCodeSchema })
      .strict()
      .nullable(),
    nodes: z
      .array(competitionNodeSummarySchema)
      .max(competitionDslLimits.maxNodes * competitionDslLimits.maxRepeat),
  })
  .strict();

/** DSL 원문. UTF-8 기준 64 KiB 이하만 허용한다. */
export const competitionDslBodySchema = z
  .object({
    expectedRevision: revisionSchema,
    dslText: z
      .string()
      .refine(
        (text) => utf8.encode(text).byteLength <= competitionDslLimits.maxBytes,
        { message: "대회 DSL은 64 KiB 이하여야 합니다." },
      ),
  })
  .strict();

export const competitionEntriesBodySchema = z
  .object({
    expectedRevision: revisionSchema,
    entriesText: z.string().max(32_768),
  })
  .strict();

export const competitionStartBodySchema = z
  .object({ expectedRevision: revisionSchema })
  .strict();

export const competitionAdvanceBodySchema = z
  .object({
    expectedRevision: revisionSchema,
    roomRevision: revisionSchema.optional(),
  })
  .strict();

export const competitionRenameBodySchema = z
  .object({ expectedRevision: revisionSchema, name: resourceNameSchema })
  .strict();

export const competitionMutationResponseSchema = z
  .object({
    revision: revisionSchema,
    status: competitionStatusSchema.optional(),
    started: z.literal(true).optional(),
  })
  .strict();

export type CompetitionPageModel = z.infer<typeof competitionPageModelSchema>;
export type CompetitionNodeSummary = z.infer<
  typeof competitionNodeSummarySchema
>;
