import { z } from "zod";
import {
  resourceAccessCodeSchema,
  resourceIdSchema,
  resourceNameSchema,
} from "./resource-ownership.ts";

export const eventCompetitionLinkSchema = z
  .object({
    competitionId: resourceIdSchema,
    competitionViewCode: resourceAccessCodeSchema,
    competitionNameSnapshot: resourceNameSchema,
    order: z.number().int().min(0).max(511),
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
