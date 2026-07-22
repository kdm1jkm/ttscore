import { z } from "zod";
import { canonicalStringify } from "./competition-dsl-compiler.ts";
import {
  competitionDslDraftV1Schema,
  competitionDslV1Schema,
} from "./competition-dsl-schema.ts";
import type {
  CompetitionDslDraftV1,
  CompetitionDslIrV1,
  CompetitionDslV1,
} from "./competition-dsl-types.ts";
import {
  assertCompetitionRuntimeMatchesIr,
  type CompetitionEntry,
  type CompetitionRuntime,
  competitionEntrySchema,
  competitionRuntimeSchema,
} from "./competition-tree.ts";
import {
  type CompetitionOwnership,
  competitionOwnershipSchema,
  resourceNameSchema,
} from "./resource-ownership.ts";

const compiledParticipantSourceSchema = z.union([
  z
    .object({
      source: z.object({ kind: z.literal("competition_entries") }).strict(),
      selector: z
        .object({
          kind: z.literal("all"),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      source: z.object({ kind: z.literal("competition_entries") }).strict(),
      selector: z
        .object({
          kind: z.literal("balanced_partition"),
          partitionIndex: z.number().int().min(0).max(63),
          partitionCount: z.number().int().min(2).max(64),
          partitionSize: z.number().int().min(1).max(512),
          emptyPolicy: z.enum(["allow", "reject"]),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      source: z
        .object({ kind: z.literal("room_result"), roomKey: z.string() })
        .strict(),
      selector: z.union([
        z
          .object({
            kind: z.literal("rank"),
            positions: z.array(z.number().int().min(1).max(512)),
          })
          .strict(),
        z.object({ kind: z.literal("winner") }).strict(),
      ]),
    })
    .strict(),
]);

const compiledNodeSchema = z
  .object({
    key: z.string().min(1).max(40),
    kind: z.enum(["round_robin", "single_elimination"]),
    slots: z.number().int().min(2).max(512),
    parentKey: z.string().nullable(),
    depth: z.number().int().min(1).max(8),
    participants: z.array(compiledParticipantSourceSchema).max(64),
  })
  .strict();

const competitionIrSchema = z
  .object({
    dslVersion: z.literal(1),
    rootKey: z.string().min(1).max(40),
    nodes: z.array(compiledNodeSchema).max(64),
  })
  .strict();

const competitionDocumentBaseSchema = z
  .object({
    schemaVersion: z.literal(1),
    entries: z.array(competitionEntrySchema).max(512).default([]),
    competition: z
      .object({
        name: resourceNameSchema,
        ownership: competitionOwnershipSchema,
      })
      .strict(),
  })
  .strict();

export const competitionDraftDocumentSchema = competitionDocumentBaseSchema
  .extend({
    status: z.literal("draft"),
    dsl: competitionDslDraftV1Schema,
  })
  .strict();

export const competitionCompiledDocumentSchema = competitionDocumentBaseSchema
  .extend({
    status: z.literal("compiled"),
    dsl: competitionDslV1Schema,
    canonicalJson: z.string().max(64 * 1024),
    ir: competitionIrSchema,
    hash: z.string().regex(/^[0-9a-f]{64}$/),
    runtime: competitionRuntimeSchema.optional(),
  })
  .strict();

export const competitionDocumentSchema = z.discriminatedUnion("status", [
  competitionDraftDocumentSchema,
  competitionCompiledDocumentSchema,
]);

export type CompetitionDocumentDraft = z.infer<
  typeof competitionDraftDocumentSchema
>;
export type CompetitionDocumentCompiled = z.infer<
  typeof competitionCompiledDocumentSchema
>;
export type CompetitionDocument = z.infer<typeof competitionDocumentSchema>;
export type {
  CompetitionEntry,
  CompetitionRuntime,
} from "./competition-tree.ts";
export {
  competitionEntrySchema,
  competitionRuntimeSchema,
} from "./competition-tree.ts";

export function createCompetitionDraftDocument(input: {
  name: string;
  ownership: CompetitionOwnership;
  dsl: CompetitionDslDraftV1;
  entries?: CompetitionEntry[];
}): CompetitionDocumentDraft {
  return competitionDraftDocumentSchema.parse({
    schemaVersion: 1,
    status: "draft",
    competition: { name: input.name, ownership: input.ownership },
    dsl: input.dsl,
    entries: input.entries ?? [],
  });
}

export function createCompetitionCompiledDocument(input: {
  name: string;
  ownership: CompetitionOwnership;
  dsl: CompetitionDslV1;
  canonicalJson: string;
  ir: CompetitionDslIrV1;
  hash: string;
  entries?: CompetitionEntry[];
  runtime?: CompetitionRuntime;
}): CompetitionDocumentCompiled {
  const document = competitionCompiledDocumentSchema.parse({
    schemaVersion: 1,
    status: "compiled",
    competition: { name: input.name, ownership: input.ownership },
    dsl: input.dsl,
    canonicalJson: input.canonicalJson,
    ir: input.ir,
    hash: input.hash,
    entries: input.entries ?? [],
    ...(input.runtime ? { runtime: input.runtime } : {}),
  });
  if (canonicalStringify(document.dsl) !== document.canonicalJson) {
    throw new Error("canonical DSL이 실제 DSL과 일치하지 않습니다.");
  }
  if (document.runtime) {
    assertCompetitionRuntimeMatchesIr(document.runtime, document.ir);
    if (document.runtime.dslHash !== document.hash) {
      throw new Error("대회 실행 트리가 DSL hash와 일치하지 않습니다.");
    }
  }
  return document;
}

export function parseCompetitionDocument(value: unknown): CompetitionDocument {
  const document = competitionDocumentSchema.parse(value);
  if (
    document.status === "compiled" &&
    canonicalStringify(document.dsl) !== document.canonicalJson
  ) {
    throw new Error("canonical DSL이 실제 DSL과 일치하지 않습니다.");
  }
  if (document.status === "compiled" && document.runtime) {
    assertCompetitionRuntimeMatchesIr(document.runtime, document.ir);
    if (document.runtime.dslHash !== document.hash) {
      throw new Error("대회 실행 트리가 DSL hash와 일치하지 않습니다.");
    }
  }
  return document;
}
