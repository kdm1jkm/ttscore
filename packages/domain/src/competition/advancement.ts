import { scoringRuleForFormat } from "../match/rules.ts";
import { winnerSideFromSets } from "../match/scoring.ts";
import { calculateStandings } from "../match/standings.ts";
import type { RoomDocument } from "../room/document.ts";
import { roomScheduleKind } from "../room/document.ts";
import { standingInputsFromMatches } from "../room/standings.ts";
import type {
  CompetitionDslCompiledParticipantSource,
  CompetitionDslIrV1,
} from "./dsl/types.ts";
import {
  type CompetitionEntry,
  type CompetitionRuntime,
  type CompetitionRuntimeNode,
  runtimeNode,
} from "./tree.ts";

export class CompetitionAdvancementNotReadyError extends Error {
  constructor() {
    super("대회 결과가 아직 다음 경기방을 만들 수 있는 상태가 아닙니다.");
    this.name = "CompetitionAdvancementNotReadyError";
  }
}

export class CompetitionAdvancementConflictError extends Error {
  constructor() {
    super("대회 결과가 이미 다음 경기방에 반영되어 정정할 수 없습니다.");
    this.name = "CompetitionAdvancementConflictError";
  }
}

export type CompetitionRoomResult = {
  ranking: string[];
};

export function resolveReadyCompetitionNodes(input: {
  runtime: CompetitionRuntime;
  ir: CompetitionDslIrV1;
  entries: CompetitionEntry[];
}) {
  const runtimeNext = structuredClone(input.runtime);
  const entriesById = new Map(input.entries.map((entry) => [entry.id, entry]));
  const irByKey = new Map(input.ir.nodes.map((node) => [node.key, node]));
  const readyNodeKeys: string[] = [];

  for (const nodeKey of input.ir.nodes.map((node) => node.key)) {
    const node = runtimeNode(runtimeNext, nodeKey);
    if (node.status !== "pending") continue;
    const irNode = irByKey.get(nodeKey);
    if (!irNode) throw new Error("대회 실행 node와 IR이 일치하지 않습니다.");
    const selected = selectParticipants(
      irNode.participants,
      runtimeNext,
      entriesById,
    );
    if (selected === null) continue;
    if (selected.length > node.slots) {
      throw new Error("대회 참가자 수가 경기방 slots를 초과했습니다.");
    }
    node.participantIds = selected;
    readyNodeKeys.push(nodeKey);
  }

  return { runtime: runtimeNext, readyNodeKeys };
}

export function markCompetitionRoomCreated(
  runtime: CompetitionRuntime,
  input: {
    nodeKey: string;
    roomId: string;
    viewCode: string;
  },
) {
  const next = structuredClone(runtime);
  const node = runtimeNode(next, input.nodeKey);
  if (node.status !== "pending" || node.room !== null) {
    throw new Error("대회 경기방이 이미 생성되었습니다.");
  }
  node.status = "room_created";
  node.room = { roomId: input.roomId, viewCode: input.viewCode };
  return next;
}

export function applyCompetitionRoomResult(input: {
  runtime: CompetitionRuntime;
  ir: CompetitionDslIrV1;
  entries: CompetitionEntry[];
  nodeKey: string;
  roomRevision: number;
  result: CompetitionRoomResult;
}) {
  const next = structuredClone(input.runtime);
  const node = runtimeNode(next, input.nodeKey);
  if (node.processedRoomRevision !== null) {
    if (input.roomRevision <= node.processedRoomRevision) {
      return { runtime: next, changed: false, readyNodeKeys: [] };
    }
    throw new CompetitionAdvancementConflictError();
  }
  if (node.status !== "room_created" || node.room === null) {
    throw new Error("결과를 취합할 대회 경기방이 없습니다.");
  }
  assertResultParticipants(node, input.result);
  node.status = "completed";
  node.processedRoomRevision = input.roomRevision;
  node.result = structuredClone(input.result);

  const resolved = resolveReadyCompetitionNodes({
    runtime: next,
    ir: input.ir,
    entries: input.entries,
  });
  resolved.runtime.status =
    runtimeNode(resolved.runtime, resolved.runtime.rootKey).status ===
    "completed"
      ? "completed"
      : "running";
  return {
    runtime: resolved.runtime,
    changed: true,
    readyNodeKeys: resolved.readyNodeKeys,
  };
}

export function deriveCompetitionRoomResult(
  document: RoomDocument,
): CompetitionRoomResult {
  if (document.room.phase !== "completed") {
    throw new CompetitionAdvancementNotReadyError();
  }

  const memberIds = document.members.map((member) => member.id);
  if (roomScheduleKind(document) === "round_robin") {
    const matches = document.matches.map((match) => ({
      player_a_member_id: match.playerA.memberId,
      player_b_member_id: match.playerB.memberId,
      status: match.status,
      sets: "sets" in match ? match.sets : [],
    }));
    return {
      ranking: calculateStandings(
        memberIds,
        standingInputsFromMatches(matches),
      ).map((standing) => standing.memberId),
    };
  }

  const finalMatches = document.matches.flatMap((match) => {
    if (match.status !== "completed" && match.status !== "corrected") {
      return [];
    }
    return [
      {
        match,
        winnerId:
          winnerSideFromSets(
            match.sets,
            scoringRuleForFormat(
              document.room.matchFormat,
              document.room.pointRule,
            ),
          ) === "A"
            ? match.playerA.memberId
            : match.playerB.memberId,
      },
    ];
  });
  if (!document.bracket) {
    throw new CompetitionAdvancementNotReadyError();
  }
  const finalRound = Math.log2(document.bracket.slotCount);
  const finalMatchId = document.bracket.matchIds.find(
    (entry) => entry.key === `${finalRound}:1`,
  )?.id;
  const finalMatch = finalMatches.find((entry) =>
    finalMatchId
      ? entry.match.id === finalMatchId
      : entry.match.roundIndex === finalRound,
  );
  if (!finalMatch) throw new CompetitionAdvancementNotReadyError();

  const ranking: string[] = [finalMatch.winnerId];
  for (const entry of [...finalMatches].sort(
    (left, right) =>
      right.match.roundIndex - left.match.roundIndex ||
      left.match.sequenceIndex - right.match.sequenceIndex,
  )) {
    const loserId =
      entry.winnerId === entry.match.playerA.memberId
        ? entry.match.playerB.memberId
        : entry.match.playerA.memberId;
    if (!ranking.includes(loserId)) ranking.push(loserId);
  }
  for (const memberId of memberIds) {
    if (!ranking.includes(memberId)) ranking.push(memberId);
  }
  return { ranking };
}

function selectParticipants(
  sources: CompetitionDslCompiledParticipantSource[],
  runtime: CompetitionRuntime,
  entriesById: Map<string, CompetitionEntry>,
) {
  const selected: string[] = [];
  for (const participant of sources) {
    const values = selectSource(participant, runtime, entriesById);
    if (values === null) return null;
    for (const id of values) {
      if (!entriesById.has(id) || selected.includes(id)) {
        throw new Error("대회 참가자 source가 중복되거나 등록되지 않았습니다.");
      }
      selected.push(id);
    }
  }
  return selected;
}

function selectSource(
  participant: CompetitionDslCompiledParticipantSource,
  runtime: CompetitionRuntime,
  entriesById: Map<string, CompetitionEntry>,
) {
  if (participant.source.kind === "competition_entries") {
    const ids = [...entriesById.keys()];
    if (participant.selector.kind === "all") return ids;
    if (participant.selector.kind !== "balanced_partition") {
      throw new Error("competition_entries selector가 올바르지 않습니다.");
    }
    if (typeof participant.selector.partitionIndex !== "number") {
      throw new Error("반복 partition index가 실행 시 해석되지 않았습니다.");
    }
    const start =
      participant.selector.partitionIndex * participant.selector.partitionSize;
    const selected = ids.slice(
      start,
      start + participant.selector.partitionSize,
    );
    if (
      selected.length === 0 &&
      participant.selector.emptyPolicy === "reject"
    ) {
      throw new CompetitionAdvancementNotReadyError();
    }
    return selected;
  }

  const sourceNode = runtimeNode(runtime, participant.source.roomKey);
  if (sourceNode.status !== "completed" || sourceNode.result === null)
    return null;
  if (participant.selector.kind === "winner") {
    return sourceNode.result.ranking.slice(0, 1);
  }
  if (participant.selector.kind !== "rank") {
    return sourceNode.result.ranking.slice(0, 1);
  }
  return participant.selector.positions.map((position) => {
    const id = sourceNode.result?.ranking[position - 1];
    if (!id) throw new CompetitionAdvancementNotReadyError();
    return id;
  });
}

function assertResultParticipants(
  node: CompetitionRuntimeNode,
  result: CompetitionRoomResult,
) {
  if (
    result.ranking.length === 0 ||
    new Set(result.ranking).size !== result.ranking.length ||
    result.ranking.some((id) => !node.participantIds.includes(id))
  ) {
    throw new Error("대회 경기방 결과 참가자가 올바르지 않습니다.");
  }
}
