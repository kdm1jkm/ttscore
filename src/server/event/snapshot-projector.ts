import type { CompetitionDslNodeDraftV1 } from "../../domain/competition/dsl/types.ts";
import { parseCompetitionDocument } from "../../domain/competition/types.ts";
import {
  type EventCompetitionLink,
  type EventCompetitionSummary,
  type EventDocument,
  type EventSnapshot,
  eventSnapshotSchema,
  parseEventDocument,
} from "../../domain/event/types.ts";
import type { CompetitionDocumentStore } from "../competition/document-store.ts";
import type { CompetitionRoomSummaryRecord } from "../room/document-store.ts";
import type { EventDocumentStore, EventRecord } from "./document-store.ts";

export type EventSnapshotRoomStore = {
  findByCompetitionId(
    competitionId: string,
  ): Promise<CompetitionRoomSummaryRecord[]>;
};

export type EventSnapshotProjectorDependencies = {
  eventStore: Pick<EventDocumentStore, "find" | "findAccessCode">;
  competitionStore: Pick<CompetitionDocumentStore, "find" | "findAccessCodes">;
  roomStore: EventSnapshotRoomStore;
};

export type EventSnapshotCompetitionInput = {
  eventId: string;
  link: EventCompetitionLink;
  record: Awaited<ReturnType<CompetitionDocumentStore["find"]>> & object;
  accessCodes: Awaited<ReturnType<CompetitionDocumentStore["findAccessCodes"]>>;
  rooms: readonly CompetitionRoomSummaryRecord[];
};

export function projectEventSnapshot(input: {
  event: EventRecord;
  document: EventDocument;
  competitions: readonly EventSnapshotCompetitionInput[];
}): EventSnapshot {
  const byId = new Map(
    input.competitions.map((competition) => [
      competition.link.competitionId,
      competition,
    ]),
  );
  const summaries = input.document.competitions.map((link) => {
    const competition = byId.get(link.competitionId);
    if (!competition) {
      throw new Error("행사 소속 대회 현황을 읽을 수 없습니다.");
    }
    return projectEventCompetitionSummary(competition);
  });
  return eventSnapshotSchema.parse({
    schemaVersion: 1,
    event: { name: input.document.event.name },
    revision: input.event.revision,
    competitions: summaries,
  });
}

export function projectEventCompetitionSummary(
  input: EventSnapshotCompetitionInput,
): EventCompetitionSummary {
  const record = input.record;
  const document = parseCompetitionDocument(record.data);
  const ownership = document.competition.ownership;
  if (
    ownership.ownershipMode !== "event_owned" ||
    ownership.ownerEventId !== input.eventId ||
    input.link.competitionId !== record.competitionId
  ) {
    throw new Error("행사 소속 대회 현황의 소유 관계가 올바르지 않습니다.");
  }
  const viewCode = input.accessCodes.find((code) => code.mode === "view")?.code;
  if (viewCode !== input.link.competitionViewCode) {
    throw new Error("행사 소속 대회 읽기 링크가 올바르지 않습니다.");
  }

  const roomCounts = countCompetitionRooms(input.rooms, record.competitionId);
  const phase = competitionPhase(document);
  return {
    competitionId: input.link.competitionId,
    competitionViewCode: input.link.competitionViewCode,
    competitionNameSnapshot: input.link.competitionNameSnapshot,
    order: input.link.order,
    competitionRevision: record.revision,
    structureKind: competitionStructureKind(document),
    phase,
    roomCounts,
    attention: competitionAttention(phase, roomCounts.total),
  };
}

export class EventSnapshotProjector {
  private readonly dependencies: EventSnapshotProjectorDependencies;

  constructor(dependencies: EventSnapshotProjectorDependencies) {
    this.dependencies = dependencies;
  }

  async projectByCode(eventCode: string): Promise<EventSnapshot | null> {
    if (!/^[A-Za-z0-9_-]{22}$/.test(eventCode)) return null;
    const access = await this.dependencies.eventStore.findAccessCode(eventCode);
    if (!access) return null;
    const event = await this.dependencies.eventStore.find(access.eventId);
    if (!event) return null;
    const document = parseEventDocument(event.data);
    const competitions = await Promise.all(
      document.competitions.map(async (link) => {
        const [record, accessCodes, rooms] = await Promise.all([
          this.dependencies.competitionStore.find(link.competitionId),
          this.dependencies.competitionStore.findAccessCodes(
            link.competitionId,
          ),
          this.dependencies.roomStore.findByCompetitionId(link.competitionId),
        ]);
        if (!record) {
          throw new Error("행사 소속 대회를 찾을 수 없습니다.");
        }
        return { eventId: event.eventId, link, record, accessCodes, rooms };
      }),
    );
    return projectEventSnapshot({ event, document, competitions });
  }
}

function competitionPhase(
  document: ReturnType<typeof parseCompetitionDocument>,
) {
  if (document.status === "draft") return "draft" as const;
  if (!document.runtime) return "compiled" as const;
  return document.runtime.status;
}

function competitionStructureKind(
  document: ReturnType<typeof parseCompetitionDocument>,
) {
  const kinds = new Set<string>();
  if (document.status === "compiled") {
    for (const node of document.ir.nodes) kinds.add(node.kind);
  } else {
    visitDslKinds(document.dsl.root, kinds);
  }
  if (kinds.size === 1) {
    const kind = [...kinds][0];
    if (kind === "round_robin" || kind === "single_elimination") return kind;
  }
  return "mixed" as const;
}

function visitDslKinds(node: CompetitionDslNodeDraftV1, kinds: Set<string>) {
  kinds.add(node.kind);
  for (const child of node.children) {
    visitDslKinds(child, kinds);
  }
}

function countCompetitionRooms(
  rooms: readonly CompetitionRoomSummaryRecord[],
  competitionId: string,
) {
  const counts = { total: 0, setup: 0, active: 0, completed: 0 };
  for (const room of rooms) {
    if (
      room.ownershipMode !== "competition_owned" ||
      room.ownerCompetitionId !== competitionId
    ) {
      continue;
    }
    counts.total += 1;
    if (room.phase === "setup") counts.setup += 1;
    else if (room.phase === "league") counts.active += 1;
    else counts.completed += 1;
  }
  return counts;
}

function competitionAttention(
  phase: ReturnType<typeof competitionPhase>,
  roomCount: number,
) {
  if (phase === "completed") return "none" as const;
  if (phase === "running" && roomCount > 0)
    return "waiting_for_results" as const;
  return "needs_setup" as const;
}
