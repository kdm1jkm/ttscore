import type { CompetitionDslNodeDraftV1 } from "../competition/dsl/types.ts";
import {
  type CompetitionDocument,
  parseCompetitionDocument,
} from "../competition/types.ts";
import type { RoomPhase } from "../room/types.ts";
import {
  type EventCompetitionLink,
  type EventCompetitionSummary,
  type EventDocument,
  type EventSnapshot,
  eventSnapshotSchema,
} from "./types.ts";

export type CompetitionRoomSummary = {
  phase: RoomPhase;
  ownerCompetitionId: string | null;
};

export type EventSnapshotCompetitionInput = {
  eventId: string;
  link: EventCompetitionLink;
  competition: {
    competitionId: string;
    revision: number;
    /** 대회 문서. 이미 파싱된 문서나 저장된 원본 모두 받는다. */
    document: unknown;
  };
  accessCodes: ReadonlyArray<{ code: string; mode: "edit" | "view" }>;
  rooms: readonly CompetitionRoomSummary[];
};

export function projectEventSnapshot(input: {
  revision: number;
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
    revision: input.revision,
    competitions: summaries,
  });
}

export function projectEventCompetitionSummary(
  input: EventSnapshotCompetitionInput,
): EventCompetitionSummary {
  const document = parseCompetitionDocument(input.competition.document);
  const ownership = document.competition.ownership;
  if (
    ownership.ownershipMode !== "event_owned" ||
    ownership.ownerEventId !== input.eventId ||
    input.link.competitionId !== input.competition.competitionId
  ) {
    throw new Error("행사 소속 대회 현황의 소유 관계가 올바르지 않습니다.");
  }
  const viewCode = input.accessCodes.find((code) => code.mode === "view")?.code;
  if (viewCode !== input.link.competitionViewCode) {
    throw new Error("행사 소속 대회 읽기 링크가 올바르지 않습니다.");
  }

  const roomCounts = countCompetitionRooms(
    input.rooms,
    input.competition.competitionId,
  );
  const phase = competitionPhase(document);
  return {
    competitionId: input.link.competitionId,
    competitionViewCode: input.link.competitionViewCode,
    competitionNameSnapshot: input.link.competitionNameSnapshot,
    order: input.link.order,
    competitionRevision: input.competition.revision,
    structureKind: competitionStructureKind(document),
    phase,
    roomCounts,
    attention: competitionAttention(phase, roomCounts.total),
  };
}

export function competitionPhase(document: CompetitionDocument) {
  if (document.status === "draft") return "draft" as const;
  if (!document.runtime) return "compiled" as const;
  return document.runtime.status;
}

export function competitionStructureKind(document: CompetitionDocument) {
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

export function countCompetitionRooms(
  rooms: readonly CompetitionRoomSummary[],
  competitionId: string,
) {
  const counts = { total: 0, setup: 0, active: 0, completed: 0 };
  for (const room of rooms) {
    if (room.ownerCompetitionId !== competitionId) continue;
    counts.total += 1;
    if (room.phase === "setup") counts.setup += 1;
    else if (room.phase === "league") counts.active += 1;
    else counts.completed += 1;
  }
  return counts;
}

export function competitionAttention(
  phase: ReturnType<typeof competitionPhase>,
  roomCount: number,
) {
  if (phase === "completed") return "none" as const;
  if (phase === "running" && roomCount > 0)
    return "waiting_for_results" as const;
  return "needs_setup" as const;
}
