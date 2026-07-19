import type {
  CompetitionDslCompiledParticipantSource,
  CompetitionDslIrV1,
} from "./competition-dsl-types.ts";
import {
  type RoomOwnership,
  resourceAccessCodeSchema,
  resourceIdSchema,
  resourceNameSchema,
  roomOwnershipSchema,
} from "./resource-ownership.ts";

export type CompetitionRoomPlanNode = {
  nodeKey: string;
  parentKey: string | null;
  depth: number;
  scheduleKind: "round_robin" | "single_elimination";
  slots: number;
  participants: CompetitionDslCompiledParticipantSource[];
  ownership: RoomOwnership;
};

export type CompetitionRoomPlan = {
  competitionId: string;
  executionOrder: string[];
  nodes: CompetitionRoomPlanNode[];
};

export function createCompetitionRoomPlan(input: {
  competitionId: string;
  competitionViewCode: string;
  competitionName: string;
  ir: CompetitionDslIrV1;
}): CompetitionRoomPlan {
  const competitionId = resourceIdSchema.parse(input.competitionId);
  const competitionViewCode = resourceAccessCodeSchema.parse(
    input.competitionViewCode,
  );
  const competitionName = resourceNameSchema.parse(input.competitionName);
  const ownership = roomOwnershipSchema.parse({
    ownershipMode: "competition_owned",
    ownerCompetitionId: competitionId,
    ownerCompetitionViewCode: competitionViewCode,
    ownerCompetitionNameSnapshot: competitionName,
  });
  const nodesByKey = new Map(input.ir.nodes.map((node) => [node.key, node]));

  if (nodesByKey.size !== input.ir.nodes.length) {
    throw new Error("compiled IR의 경기방 key가 중복되었습니다.");
  }
  if (!nodesByKey.has(input.ir.rootKey)) {
    throw new Error("compiled IR의 root 경기방을 찾을 수 없습니다.");
  }
  const root = nodesByKey.get(input.ir.rootKey);
  if (!root || root.parentKey !== null || root.depth !== 1) {
    throw new Error("compiled IR의 root 경기방 관계가 올바르지 않습니다.");
  }

  const nodes = input.ir.nodes.map((node, index) => {
    if (node.parentKey !== null && !nodesByKey.has(node.parentKey)) {
      throw new Error("compiled IR의 parent 경기방을 찾을 수 없습니다.");
    }
    if (node.parentKey !== null) {
      const parent = nodesByKey.get(node.parentKey);
      const parentIndex = input.ir.nodes.findIndex(
        (candidate) => candidate.key === node.parentKey,
      );
      if (parentIndex <= index) {
        throw new Error("compiled IR은 child-first 순서여야 합니다.");
      }
      if (!parent || node.depth !== parent.depth + 1) {
        throw new Error("compiled IR의 parent depth가 올바르지 않습니다.");
      }
    }
    return {
      nodeKey: node.key,
      parentKey: node.parentKey,
      depth: node.depth,
      scheduleKind: node.kind,
      slots: node.slots,
      participants: structuredClone(node.participants),
      ownership: structuredClone(ownership),
    } satisfies CompetitionRoomPlanNode;
  });

  if (
    nodes.some(
      (node) => node.parentKey === null && node.nodeKey !== input.ir.rootKey,
    )
  ) {
    throw new Error("compiled IR에 연결되지 않은 root 경기방이 있습니다.");
  }

  return {
    competitionId,
    executionOrder: nodes.map((node) => node.nodeKey),
    nodes,
  };
}
