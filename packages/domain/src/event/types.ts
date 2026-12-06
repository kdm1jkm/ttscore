import { z } from "zod";
import {
  resourceAccessCodeSchema,
  resourceIdSchema,
  resourceNameSchema,
} from "../resource/ownership.ts";

export const eventCompetitionLinkSchema = z
  .object({
    competitionId: resourceIdSchema,
    competitionViewCode: resourceAccessCodeSchema,
    competitionNameSnapshot: resourceNameSchema,
    order: z.number().int().min(0).max(511),
  })
  .strict();

export const eventCompetitionPhaseSchema = z.enum([
  "draft",
  "compiled",
  "running",
  "completed",
]);

export const eventCompetitionStructureKindSchema = z.enum([
  "round_robin",
  "single_elimination",
  "mixed",
]);

export const eventCompetitionAttentionSchema = z.enum([
  "none",
  "needs_setup",
  "waiting_for_results",
]);

export const eventCompetitionRoomCountsSchema = z
  .object({
    total: z.number().int().min(0).max(64),
    setup: z.number().int().min(0).max(64),
    active: z.number().int().min(0).max(64),
    completed: z.number().int().min(0).max(64),
  })
  .strict()
  .refine(
    (counts) =>
      counts.setup + counts.active + counts.completed === counts.total,
    "행사 대회 경기방 수가 일치하지 않습니다.",
  );

export const eventCompetitionSummarySchema = z
  .object({
    competitionId: resourceIdSchema,
    competitionViewCode: resourceAccessCodeSchema,
    competitionNameSnapshot: resourceNameSchema,
    order: z.number().int().min(0).max(511),
    competitionRevision: z.number().int().min(1),
    structureKind: eventCompetitionStructureKindSchema,
    phase: eventCompetitionPhaseSchema,
    roomCounts: eventCompetitionRoomCountsSchema,
    attention: eventCompetitionAttentionSchema,
  })
  .strict();

export const eventSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    event: z.object({ name: resourceNameSchema }).strict(),
    revision: z.number().int().min(1),
    competitions: z.array(eventCompetitionSummarySchema).max(512),
  })
  .strict();

export const eventDocumentV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    event: z.object({ name: resourceNameSchema }).strict(),
    competitions: z.array(eventCompetitionLinkSchema).max(512),
  })
  .strict();

export type EventCompetitionLink = z.infer<typeof eventCompetitionLinkSchema>;
export type EventDocument = z.infer<typeof eventDocumentV1Schema>;
export type EventCompetitionSummary = z.infer<
  typeof eventCompetitionSummarySchema
>;
export type EventSnapshot = z.infer<typeof eventSnapshotSchema>;

export function createEventDocument(name: string): EventDocument {
  return eventDocumentV1Schema.parse({
    schemaVersion: 1,
    event: { name },
    competitions: [],
  });
}

export function parseEventDocument(value: unknown): EventDocument {
  const parsed = eventDocumentV1Schema.parse(value);
  const ids = new Set<string>();
  const orders = new Set<number>();

  for (const link of parsed.competitions) {
    if (ids.has(link.competitionId)) {
      throw new Error("행사 문서에 대회가 중복되어 있습니다.");
    }
    if (orders.has(link.order)) {
      throw new Error("행사 문서의 대회 순서가 중복되어 있습니다.");
    }
    ids.add(link.competitionId);
    orders.add(link.order);
  }

  return parsed;
}

export function reorderEventCompetition(
  document: EventDocument,
  competitionId: string,
  order: number,
): EventDocument {
  if (
    !Number.isInteger(order) ||
    order < 0 ||
    order >= document.competitions.length
  ) {
    throw new Error("행사 대회 순서가 올바르지 않습니다.");
  }
  const currentIndex = document.competitions.findIndex(
    (link) => link.competitionId === competitionId,
  );
  if (currentIndex < 0) {
    throw new Error("행사에 속한 대회를 찾을 수 없습니다.");
  }

  const ordered = [...document.competitions].sort(
    (left, right) => left.order - right.order,
  );
  const orderedIndex = ordered.findIndex(
    (link) =>
      link.competitionId === document.competitions[currentIndex]?.competitionId,
  );
  const [moved] = ordered.splice(orderedIndex, 1);
  if (!moved) throw new Error("행사 대회 순서를 바꾸지 못했습니다.");
  ordered.splice(order, 0, moved);
  return parseEventDocument({
    ...document,
    competitions: ordered.map((link, index) => ({ ...link, order: index })),
  });
}

export function appendEventCompetition(
  document: EventDocument,
  link: Omit<EventCompetitionLink, "order"> & { order?: number },
): EventDocument {
  if (
    document.competitions.some(
      (candidate) => candidate.competitionId === link.competitionId,
    )
  ) {
    throw new Error("이미 행사에 등록된 대회입니다.");
  }

  const nextOrder =
    link.order ??
    document.competitions.reduce(
      (maximum, candidate) => Math.max(maximum, candidate.order),
      -1,
    ) + 1;
  return parseEventDocument({
    ...document,
    competitions: [...document.competitions, { ...link, order: nextOrder }],
  });
}
