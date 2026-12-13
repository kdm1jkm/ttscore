import { z } from "zod";
import {
  resourceAccessCodeSchema,
  resourceIdSchema,
} from "../resource/ownership.ts";
import { skillLevelSchema } from "../room/handicap.ts";
import type {
  CompetitionDslIrV1,
  CompetitionDslRoomKind,
} from "./dsl/types.ts";

const uuidV7Schema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );

export const competitionEntrySchema = z
  .object({
    id: uuidV7Schema,
    displayName: z.string().trim().min(2).max(40),
    skillLevel: skillLevelSchema,
    affiliation: z.string().trim().min(1).max(40).optional(),
  })
  .strict();

export type CompetitionEntry = z.infer<typeof competitionEntrySchema>;

const competitionRuntimeRoomSchema = z
  .object({
    roomId: resourceIdSchema,
    viewCode: resourceAccessCodeSchema,
  })
  .strict();

const competitionRuntimeResultSchema = z
  .object({
    ranking: z.array(uuidV7Schema).min(1).max(512),
  })
  .strict();

export const competitionRuntimeNodeSchema = z
  .object({
    nodeKey: z.string().min(1).max(40),
    parentKey: z.string().min(1).max(40).nullable(),
    children: z.array(z.string().min(1).max(40)).max(64),
    depth: z.number().int().min(1).max(8),
    kind: z.enum(["round_robin", "single_elimination"]),
    slots: z.number().int().min(2).max(512),
    participantIds: z.array(uuidV7Schema).max(512),
    status: z.enum(["pending", "room_created", "completed"]),
    room: competitionRuntimeRoomSchema.nullable(),
    processedRoomRevision: z.number().int().nonnegative().nullable(),
    result: competitionRuntimeResultSchema.nullable(),
  })
  .strict();

export const competitionRuntimeSchema = z
  .object({
    version: z.literal(1),
    dslHash: z.string().regex(/^[0-9a-f]{64}$/),
    rootKey: z.string().min(1).max(40),
    status: z.enum(["running", "completed"]),
    nodes: z.array(competitionRuntimeNodeSchema).min(1).max(64),
  })
  .strict();

export type CompetitionRuntimeNode = z.infer<
  typeof competitionRuntimeNodeSchema
>;
export type CompetitionRuntime = z.infer<typeof competitionRuntimeSchema>;
export type CompetitionRuntimeRoom = z.infer<
  typeof competitionRuntimeRoomSchema
>;
export type CompetitionRuntimeResult = z.infer<
  typeof competitionRuntimeResultSchema
>;

export function createCompetitionRuntimeTree(input: {
  dslHash: string;
  ir: CompetitionDslIrV1;
}): CompetitionRuntime {
  const nodesByKey = new Map(input.ir.nodes.map((node) => [node.key, node]));
  const childrenByParent = new Map<string, string[]>();
  for (const node of input.ir.nodes) {
    if (node.parentKey === null) continue;
    const children = childrenByParent.get(node.parentKey) ?? [];
    children.push(node.key);
    childrenByParent.set(node.parentKey, children);
  }

  const nodes = input.ir.nodes.map((node) => ({
    nodeKey: node.key,
    parentKey: node.parentKey,
    children: [...(childrenByParent.get(node.key) ?? [])],
    depth: node.depth,
    kind: node.kind,
    slots: node.slots,
    participantIds: [],
    status: "pending" as const,
    room: null,
    processedRoomRevision: null,
    result: null,
  }));

  if (!nodesByKey.has(input.ir.rootKey) || nodes.length === 0) {
    throw new Error("대회 실행 트리의 root가 올바르지 않습니다.");
  }

  return competitionRuntimeSchema.parse({
    version: 1,
    dslHash: input.dslHash,
    rootKey: input.ir.rootKey,
    status: "running",
    nodes,
  });
}

export function assertCompetitionRuntimeMatchesIr(
  runtime: CompetitionRuntime,
  ir: CompetitionDslIrV1,
) {
  if (
    runtime.rootKey !== ir.rootKey ||
    runtime.nodes.length !== ir.nodes.length
  ) {
    throw new Error("대회 실행 트리가 승인된 DSL 구조와 다릅니다.");
  }

  const runtimeByKey = new Map(
    runtime.nodes.map((node) => [node.nodeKey, node]),
  );
  for (const node of ir.nodes) {
    const runtimeNode = runtimeByKey.get(node.key);
    if (
      !runtimeNode ||
      runtimeNode.parentKey !== node.parentKey ||
      runtimeNode.depth !== node.depth ||
      runtimeNode.kind !== node.kind ||
      runtimeNode.slots !== node.slots
    ) {
      throw new Error("대회 실행 트리가 승인된 DSL 구조와 다릅니다.");
    }
  }
}

export function runtimeNode(
  runtime: CompetitionRuntime,
  nodeKey: string,
): CompetitionRuntimeNode {
  const node = runtime.nodes.find((candidate) => candidate.nodeKey === nodeKey);
  if (!node) throw new Error("대회 실행 node를 찾을 수 없습니다.");
  return node;
}

export function roomKindForRuntimeNode(
  node: Pick<CompetitionRuntimeNode, "kind">,
): CompetitionDslRoomKind {
  return node.kind;
}
