import type { CompetitionDslIrV1 } from "@ttscore/domain/competition/dsl/types";
import type { CompetitionRuntime } from "@ttscore/domain/competition/tree";
import {
  type CompetitionDocument,
  type CompetitionEntry,
  parseCompetitionDocument,
} from "@ttscore/domain/competition/types";
import type { CompetitionOwnership } from "@ttscore/domain/resource/ownership";
import { and, asc, eq, max } from "drizzle-orm";
import { chunked, type Executor, type Tx } from "../db/client.ts";
import {
  competitionAccessCodes,
  competitionEntries,
  competitionNodeParticipants,
  competitionNodeResults,
  competitionNodes,
  competitions,
  eventAccessCodes,
  events,
  roomAccessCodes,
} from "../db/schema.ts";

export type CompetitionRow = typeof competitions.$inferSelect;
export type CompetitionStatus = CompetitionRow["status"];

export type LoadedCompetition = {
  row: CompetitionRow;
  document: CompetitionDocument;
};

// ── access codes ────────────────────────────────────────────────────────

export function findCompetitionAccess(ex: Executor, code: string) {
  return ex
    .select({
      competitionId: competitionAccessCodes.competitionId,
      mode: competitionAccessCodes.mode,
    })
    .from(competitionAccessCodes)
    .where(eq(competitionAccessCodes.code, code))
    .get();
}

export function findCompetitionCodes(ex: Executor, competitionId: string) {
  const rows = ex
    .select({
      code: competitionAccessCodes.code,
      mode: competitionAccessCodes.mode,
    })
    .from(competitionAccessCodes)
    .where(eq(competitionAccessCodes.competitionId, competitionId))
    .all();
  const edit = rows.find((row) => row.mode === "edit")?.code;
  const view = rows.find((row) => row.mode === "view")?.code;
  if (!edit || !view) throw new Error("대회 접근 코드가 없습니다.");
  return { edit, view };
}

// ── load ────────────────────────────────────────────────────────────────

export function findCompetitionRow(ex: Executor, competitionId: string) {
  return ex
    .select()
    .from(competitions)
    .where(eq(competitions.id, competitionId))
    .get();
}

export function loadCompetition(
  ex: Executor,
  competitionId: string,
): LoadedCompetition | undefined {
  const row = findCompetitionRow(ex, competitionId);
  if (!row) return undefined;
  return { row, document: loadCompetitionDocument(ex, row) };
}

export function loadEntries(ex: Executor, competitionId: string) {
  return ex
    .select()
    .from(competitionEntries)
    .where(eq(competitionEntries.competitionId, competitionId))
    .orderBy(asc(competitionEntries.position))
    .all()
    .map(
      (entry): CompetitionEntry => ({
        id: entry.id,
        displayName: entry.displayName,
        skillLevel: entry.skillLevel,
        ...(entry.affiliation ? { affiliation: entry.affiliation } : {}),
      }),
    );
}

export function loadOwnership(
  ex: Executor,
  row: CompetitionRow,
): CompetitionOwnership {
  if (row.ownerEventId === null) return { ownershipMode: "standalone" };
  const event = ex
    .select({ name: events.name, viewCode: eventAccessCodes.code })
    .from(events)
    .innerJoin(
      eventAccessCodes,
      and(
        eq(eventAccessCodes.eventId, events.id),
        eq(eventAccessCodes.mode, "view"),
      ),
    )
    .where(eq(events.id, row.ownerEventId))
    .get();
  if (!event) throw new Error("대회 소속 행사를 찾을 수 없습니다.");
  return {
    ownershipMode: "event_owned",
    ownerEventId: row.ownerEventId,
    ownerEventViewCode: event.viewCode,
    ownerEventNameSnapshot: event.name,
  };
}

/** 정규화 행을 도메인 대회 문서로 복원하고 도메인 스키마로 검증한다. */
export function loadCompetitionDocument(
  ex: Executor,
  row: CompetitionRow,
): CompetitionDocument {
  const base = {
    schemaVersion: 1,
    entries: loadEntries(ex, row.id),
    competition: { name: row.name, ownership: loadOwnership(ex, row) },
    dsl: JSON.parse(row.dslJson) as unknown,
  };
  if (row.status === "draft") {
    return parseCompetitionDocument({ ...base, status: "draft" });
  }
  const ir = JSON.parse(row.irJson ?? "null") as CompetitionDslIrV1;
  return parseCompetitionDocument({
    ...base,
    status: "compiled",
    canonicalJson: row.canonicalJson,
    ir,
    hash: row.dslHash,
    ...(row.status === "running" || row.status === "completed"
      ? { runtime: loadRuntime(ex, row, ir) }
      : {}),
  });
}

function loadRuntime(
  ex: Executor,
  row: CompetitionRow,
  ir: CompetitionDslIrV1,
): CompetitionRuntime {
  const nodeRows = ex
    .select({
      node: competitionNodes,
      viewCode: roomAccessCodes.code,
    })
    .from(competitionNodes)
    .leftJoin(
      roomAccessCodes,
      and(
        eq(roomAccessCodes.roomId, competitionNodes.roomId),
        eq(roomAccessCodes.mode, "view"),
      ),
    )
    .where(eq(competitionNodes.competitionId, row.id))
    .orderBy(asc(competitionNodes.position))
    .all();
  const participants = ex
    .select()
    .from(competitionNodeParticipants)
    .where(eq(competitionNodeParticipants.competitionId, row.id))
    .orderBy(
      asc(competitionNodeParticipants.nodeKey),
      asc(competitionNodeParticipants.position),
    )
    .all();
  const results = ex
    .select()
    .from(competitionNodeResults)
    .where(eq(competitionNodeResults.competitionId, row.id))
    .orderBy(
      asc(competitionNodeResults.nodeKey),
      asc(competitionNodeResults.rank),
    )
    .all();

  return {
    version: 1,
    dslHash: row.dslHash ?? "",
    rootKey: ir.rootKey,
    status: row.status === "completed" ? "completed" : "running",
    nodes: nodeRows.map(({ node, viewCode }) => {
      const ranking = results
        .filter((result) => result.nodeKey === node.nodeKey)
        .map((result) => result.entryId);
      return {
        nodeKey: node.nodeKey,
        parentKey: node.parentKey,
        children: nodeRows
          .filter(({ node: child }) => child.parentKey === node.nodeKey)
          .map(({ node: child }) => child.nodeKey),
        depth: node.depth,
        kind: node.kind,
        slots: node.slots,
        participantIds: participants
          .filter((participant) => participant.nodeKey === node.nodeKey)
          .map((participant) => participant.entryId),
        status: node.status,
        room:
          node.roomId === null
            ? null
            : { roomId: node.roomId, viewCode: viewCode ?? "" },
        processedRoomRevision: node.processedRoomRevision,
        result: ranking.length > 0 ? { ranking } : null,
      };
    }),
  };
}

// ── write ───────────────────────────────────────────────────────────────

export function insertCompetition(
  tx: Tx,
  input: {
    competitionId: string;
    name: string;
    dslJson: string;
    ownerEventId?: string;
    eventOrder?: number;
    editCode: string;
    viewCode: string;
    now: number;
  },
) {
  tx.insert(competitions)
    .values({
      id: input.competitionId,
      ownerEventId: input.ownerEventId ?? null,
      eventOrder: input.eventOrder ?? null,
      name: input.name,
      status: "draft",
      dslJson: input.dslJson,
      revision: 1,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .run();
  tx.insert(competitionAccessCodes)
    .values([
      {
        code: input.editCode,
        competitionId: input.competitionId,
        mode: "edit",
      },
      {
        code: input.viewCode,
        competitionId: input.competitionId,
        mode: "view",
      },
    ])
    .run();
}

export function nextEventOrder(ex: Executor, eventId: string) {
  const row = ex
    .select({ value: max(competitions.eventOrder) })
    .from(competitions)
    .where(eq(competitions.ownerEventId, eventId))
    .get();
  return row?.value === null || row?.value === undefined ? 0 : row.value + 1;
}

export function replaceEntries(
  tx: Tx,
  competitionId: string,
  entries: readonly CompetitionEntry[],
) {
  tx.delete(competitionEntries)
    .where(eq(competitionEntries.competitionId, competitionId))
    .run();
  const rows = entries.map((entry, position) => ({
    competitionId,
    id: entry.id,
    position,
    displayName: entry.displayName,
    skillLevel: entry.skillLevel,
    affiliation: entry.affiliation ?? null,
  }));
  for (const chunk of chunked(rows)) {
    tx.insert(competitionEntries).values(chunk).run();
  }
}

/**
 * 실행 트리를 정규화 행에 반영한다. 이전 트리가 없으면 모든 node를 삽입하고,
 * 있으면 바뀐 node의 상태·참가자·결과만 다시 쓴다.
 */
export function writeRuntime(
  tx: Tx,
  competitionId: string,
  previous: CompetitionRuntime | undefined,
  next: CompetitionRuntime,
) {
  const previousByKey = new Map(
    (previous?.nodes ?? []).map((node) => [node.nodeKey, node]),
  );
  for (const [position, node] of next.nodes.entries()) {
    const before = previousByKey.get(node.nodeKey);
    const columns = {
      status: node.status,
      roomId: node.room?.roomId ?? null,
      processedRoomRevision: node.processedRoomRevision,
    };
    if (!before) {
      tx.insert(competitionNodes)
        .values({
          competitionId,
          nodeKey: node.nodeKey,
          parentKey: node.parentKey,
          position,
          depth: node.depth,
          kind: node.kind,
          slots: node.slots,
          ...columns,
        })
        .run();
    } else if (
      before.status !== node.status ||
      (before.room?.roomId ?? null) !== columns.roomId ||
      before.processedRoomRevision !== node.processedRoomRevision
    ) {
      tx.update(competitionNodes)
        .set(columns)
        .where(
          and(
            eq(competitionNodes.competitionId, competitionId),
            eq(competitionNodes.nodeKey, node.nodeKey),
          ),
        )
        .run();
    }
    const nodeWhere = (
      table: typeof competitionNodeParticipants | typeof competitionNodeResults,
    ) =>
      and(
        eq(table.competitionId, competitionId),
        eq(table.nodeKey, node.nodeKey),
      );
    if (
      JSON.stringify(before?.participantIds ?? []) !==
      JSON.stringify(node.participantIds)
    ) {
      tx.delete(competitionNodeParticipants)
        .where(nodeWhere(competitionNodeParticipants))
        .run();
      const rows = node.participantIds.map((entryId, index) => ({
        competitionId,
        nodeKey: node.nodeKey,
        position: index,
        entryId,
      }));
      for (const chunk of chunked(rows)) {
        tx.insert(competitionNodeParticipants).values(chunk).run();
      }
    }
    if (
      JSON.stringify(before?.result ?? null) !== JSON.stringify(node.result)
    ) {
      tx.delete(competitionNodeResults)
        .where(nodeWhere(competitionNodeResults))
        .run();
      const rows = (node.result?.ranking ?? []).map((entryId, index) => ({
        competitionId,
        nodeKey: node.nodeKey,
        rank: index + 1,
        entryId,
      }));
      for (const chunk of chunked(rows)) {
        tx.insert(competitionNodeResults).values(chunk).run();
      }
    }
  }
}

export function updateCompetitionRow(
  tx: Tx,
  competitionId: string,
  values: Partial<
    Pick<
      CompetitionRow,
      "name" | "status" | "dslJson" | "canonicalJson" | "irJson" | "dslHash"
    >
  > & { revision: number; updatedAt: number },
) {
  tx.update(competitions)
    .set(values)
    .where(eq(competitions.id, competitionId))
    .run();
}

export function listNodeRooms(ex: Executor, competitionId: string) {
  return ex
    .select({
      nodeKey: competitionNodes.nodeKey,
      roomId: competitionNodes.roomId,
      mode: roomAccessCodes.mode,
      code: roomAccessCodes.code,
    })
    .from(competitionNodes)
    .innerJoin(
      roomAccessCodes,
      eq(roomAccessCodes.roomId, competitionNodes.roomId),
    )
    .where(eq(competitionNodes.competitionId, competitionId))
    .all();
}
