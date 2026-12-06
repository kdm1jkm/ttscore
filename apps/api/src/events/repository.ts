import type { CompetitionDslNodeDraftV1 } from "@ttscore/domain/competition/dsl/types";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import type { Executor, Tx } from "../db/client.ts";
import {
  competitionAccessCodes,
  competitions,
  eventAccessCodes,
  events,
  rooms,
} from "../db/schema.ts";

export type EventRow = typeof events.$inferSelect;

export function findEventAccess(ex: Executor, code: string) {
  return ex
    .select({ eventId: eventAccessCodes.eventId, mode: eventAccessCodes.mode })
    .from(eventAccessCodes)
    .where(eq(eventAccessCodes.code, code))
    .get();
}

export function findEventCodes(ex: Executor, eventId: string) {
  const rows = ex
    .select({ code: eventAccessCodes.code, mode: eventAccessCodes.mode })
    .from(eventAccessCodes)
    .where(eq(eventAccessCodes.eventId, eventId))
    .all();
  const edit = rows.find((row) => row.mode === "edit")?.code;
  const view = rows.find((row) => row.mode === "view")?.code;
  if (!edit || !view) throw new Error("행사 접근 코드가 없습니다.");
  return { edit, view };
}

export function findEventRow(ex: Executor, eventId: string) {
  return ex.select().from(events).where(eq(events.id, eventId)).get();
}

export function insertEvent(
  tx: Tx,
  input: {
    eventId: string;
    name: string;
    editCode: string;
    viewCode: string;
    now: number;
  },
) {
  tx.insert(events)
    .values({
      id: input.eventId,
      name: input.name,
      revision: 1,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .run();
  tx.insert(eventAccessCodes)
    .values([
      { code: input.editCode, eventId: input.eventId, mode: "edit" },
      { code: input.viewCode, eventId: input.eventId, mode: "view" },
    ])
    .run();
}

export function updateEventRow(
  tx: Tx,
  eventId: string,
  values: { name?: string; revision: number; updatedAt: number },
) {
  tx.update(events).set(values).where(eq(events.id, eventId)).run();
}

/** 행사 소속 대회 목록(행사 내 순서대로)과 읽기 코드. */
export function listEventCompetitions(ex: Executor, eventId: string) {
  return ex
    .select({
      id: competitions.id,
      name: competitions.name,
      status: competitions.status,
      revision: competitions.revision,
      eventOrder: competitions.eventOrder,
      dslJson: competitions.dslJson,
      irJson: competitions.irJson,
      viewCode: competitionAccessCodes.code,
    })
    .from(competitions)
    .innerJoin(
      competitionAccessCodes,
      and(
        eq(competitionAccessCodes.competitionId, competitions.id),
        eq(competitionAccessCodes.mode, "view"),
      ),
    )
    .where(eq(competitions.ownerEventId, eventId))
    .orderBy(asc(competitions.eventOrder))
    .all();
}

/** 대회별 경기방 phase 개수. */
export function countCompetitionRoomPhases(
  ex: Executor,
  competitionIds: readonly string[],
) {
  const counts = new Map<
    string,
    { total: number; setup: number; active: number; completed: number }
  >();
  if (competitionIds.length === 0) return counts;
  const rows = ex
    .select({
      competitionId: rooms.ownerCompetitionId,
      phase: rooms.phase,
      value: count(),
    })
    .from(rooms)
    .where(inArray(rooms.ownerCompetitionId, [...competitionIds]))
    .groupBy(rooms.ownerCompetitionId, rooms.phase)
    .all();
  for (const row of rows) {
    if (!row.competitionId) continue;
    const entry = counts.get(row.competitionId) ?? {
      total: 0,
      setup: 0,
      active: 0,
      completed: 0,
    };
    entry.total += row.value;
    if (row.phase === "setup") entry.setup += row.value;
    else if (row.phase === "league") entry.active += row.value;
    else entry.completed += row.value;
    counts.set(row.competitionId, entry);
  }
  return counts;
}

export function setCompetitionOrders(tx: Tx, orderedIds: readonly string[]) {
  for (const [order, competitionId] of orderedIds.entries()) {
    tx.update(competitions)
      .set({ eventOrder: order })
      .where(eq(competitions.id, competitionId))
      .run();
  }
}

/** DSL 초안 또는 IR에서 경기방 종류 구성을 계산한다(domain competitionStructureKind와 같은 규칙). */
export function structureKindOf(row: {
  status: string;
  dslJson: string;
  irJson: string | null;
}) {
  const kinds = new Set<string>();
  if (row.status !== "draft" && row.irJson) {
    const ir = JSON.parse(row.irJson) as { nodes: Array<{ kind: string }> };
    for (const node of ir.nodes) kinds.add(node.kind);
  } else {
    const dsl = JSON.parse(row.dslJson) as { root: CompetitionDslNodeDraftV1 };
    const visit = (node: CompetitionDslNodeDraftV1) => {
      kinds.add(node.kind);
      for (const child of node.children) visit(child);
    };
    visit(dsl.root);
  }
  if (kinds.size === 1) {
    const kind = [...kinds][0];
    if (kind === "round_robin" || kind === "single_elimination") return kind;
  }
  return "mixed" as const;
}
