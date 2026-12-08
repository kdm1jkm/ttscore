import { createCompetitionDslTemplate } from "@ttscore/domain/competition/dsl/templates";
import { competitionAttention } from "@ttscore/domain/event/summary";
import {
  type EventSnapshot,
  eventSnapshotSchema,
  parseEventDocument,
  reorderEventCompetition,
} from "@ttscore/domain/event/types";
import { resourceNameInput } from "@ttscore/domain/resource/ownership";
import type {
  createEventCompetitionResponseSchema,
  createEventResponseSchema,
  EventPageModel,
  revisionResponseSchema,
} from "@ttscore/protocol/http/events";
import type { ResourceMutation } from "@ttscore/protocol/primitives";
import type { z } from "zod";
import {
  insertCompetition,
  nextEventOrder,
} from "../competitions/repository.ts";
import { type Db, retryOnUniqueViolation, type Tx } from "../db/client.ts";
import { notFound, readOnly, staleRevision, validation } from "../errors.ts";
import { createAccessCode, createUuidV7String } from "../ids.ts";
import type { Notifier } from "../notify.ts";
import {
  countCompetitionRoomPhases,
  type EventRow,
  findEventAccess,
  findEventCodes,
  findEventRow,
  insertEvent,
  listEventCompetitions,
  setCompetitionOrders,
  structureKindOf,
  updateEventRow,
} from "./repository.ts";

const maximumCreateAttempts = 8;

type CreateEventResponse = z.infer<typeof createEventResponseSchema>;
type CreateEventCompetitionResponse = z.infer<
  typeof createEventCompetitionResponseSchema
>;
type RevisionResponse = z.infer<typeof revisionResponseSchema>;

export type EventServiceDeps = {
  db: Db;
  notifier: Notifier;
  now: () => number;
};

export function createEventService(deps: EventServiceDeps) {
  const { db, notifier, now } = deps;

  function publish(
    eventId: string,
    revision: number,
    mutation: ResourceMutation,
  ) {
    notifier.publish({
      resource: { kind: "event", id: eventId },
      revision,
      mutation,
    });
  }

  function requireEditable(tx: Tx, code: string): EventRow {
    const access = findEventAccess(tx, code);
    if (!access) throw notFound("행사를 찾을 수 없습니다.");
    if (access.mode !== "edit") throw readOnly("보기 전용 행사 링크입니다.");
    const row = findEventRow(tx, access.eventId);
    if (!row) throw notFound("행사를 찾을 수 없습니다.");
    return row;
  }

  function snapshot(eventId: string, row: EventRow): EventSnapshot {
    const list = listEventCompetitions(db, eventId);
    const counts = countCompetitionRoomPhases(
      db,
      list.map((competition) => competition.id),
    );
    return eventSnapshotSchema.parse({
      schemaVersion: 1,
      event: { name: row.name },
      revision: row.revision,
      competitions: list.map((competition, order) => {
        const roomCounts = counts.get(competition.id) ?? {
          total: 0,
          setup: 0,
          active: 0,
          completed: 0,
        };
        return {
          competitionId: competition.id,
          competitionViewCode: competition.viewCode,
          competitionNameSnapshot: competition.name,
          order,
          competitionRevision: competition.revision,
          structureKind: structureKindOf(competition),
          phase: competition.status,
          roomCounts,
          attention: competitionAttention(competition.status, roomCounts.total),
        };
      }),
    });
  }

  return {
    createEvent(name: string): CreateEventResponse {
      const validName = requireName(name);
      return retryOnUniqueViolation(maximumCreateAttempts, () => {
        const eventId = createUuidV7String();
        const editCode = createAccessCode();
        const viewCode = createAccessCode();
        db.transaction(
          (tx) =>
            insertEvent(tx, {
              eventId,
              name: validName,
              editCode,
              viewCode,
              now: now(),
            }),
          { behavior: "immediate" },
        );
        return { editCode, viewCode, eventId };
      });
    },

    getEventPageModel(code: string): EventPageModel {
      const access = findEventAccess(db, code);
      if (!access) throw notFound("행사를 찾을 수 없습니다.");
      const row = findEventRow(db, access.eventId);
      if (!row) throw notFound("행사를 찾을 수 없습니다.");
      return {
        access: access.mode,
        code,
        realtimeKey: row.id,
        viewCode: findEventCodes(db, row.id).view,
        snapshot: snapshot(row.id, row),
      };
    },

    updateEventName(
      code: string,
      expectedRevision: number,
      name: string,
    ): RevisionResponse {
      const validName = requireName(name);
      const result = db.transaction(
        (tx) => {
          const row = requireEditable(tx, code);
          if (row.revision !== expectedRevision) throw staleRevision();
          const revision = row.revision + 1;
          updateEventRow(tx, row.id, {
            name: validName,
            revision,
            updatedAt: now(),
          });
          return { eventId: row.id, revision };
        },
        { behavior: "immediate" },
      );
      publish(result.eventId, result.revision, "event.name-updated");
      return { revision: result.revision };
    },

    createEventCompetition(
      code: string,
      name: string,
    ): CreateEventCompetitionResponse {
      const validName = requireName(name);
      const result = retryOnUniqueViolation(maximumCreateAttempts, () =>
        db.transaction(
          (tx) => {
            const row = requireEditable(tx, code);
            const competitionId = createUuidV7String();
            const editCode = createAccessCode();
            const viewCode = createAccessCode();
            const timestamp = now();
            insertCompetition(tx, {
              competitionId,
              name: validName,
              dslJson: JSON.stringify(
                createCompetitionDslTemplate("round_robin_only"),
              ),
              ownerEventId: row.id,
              eventOrder: nextEventOrder(tx, row.id),
              editCode,
              viewCode,
              now: timestamp,
            });
            const eventRevision = row.revision + 1;
            updateEventRow(tx, row.id, {
              revision: eventRevision,
              updatedAt: timestamp,
            });
            return {
              eventId: row.id,
              response: { editCode, viewCode, competitionId, eventRevision },
            };
          },
          { behavior: "immediate" },
        ),
      );
      publish(
        result.eventId,
        result.response.eventRevision,
        "event.competition-created",
      );
      return result.response;
    },

    reorderEventCompetition(
      code: string,
      input: { expectedRevision: number; competitionId: string; order: number },
    ): RevisionResponse {
      const result = db.transaction(
        (tx) => {
          const row = requireEditable(tx, code);
          if (row.revision !== input.expectedRevision) throw staleRevision();
          const list = listEventCompetitions(tx, row.id);
          let reordered: ReturnType<typeof reorderEventCompetition>;
          try {
            reordered = reorderEventCompetition(
              parseEventDocument({
                schemaVersion: 1,
                event: { name: row.name },
                competitions: list.map((competition, order) => ({
                  competitionId: competition.id,
                  competitionViewCode: competition.viewCode,
                  competitionNameSnapshot: competition.name,
                  order,
                })),
              }),
              input.competitionId,
              input.order,
            );
          } catch (error) {
            throw validation(
              error instanceof Error ? error.message : undefined,
            );
          }
          setCompetitionOrders(
            tx,
            [...reordered.competitions]
              .sort((left, right) => left.order - right.order)
              .map((link) => link.competitionId),
          );
          const revision = row.revision + 1;
          updateEventRow(tx, row.id, { revision, updatedAt: now() });
          return { eventId: row.id, revision };
        },
        { behavior: "immediate" },
      );
      publish(result.eventId, result.revision, "event.competition-reordered");
      return { revision: result.revision };
    },
  };
}

export type EventService = ReturnType<typeof createEventService>;

function requireName(value: string) {
  const result = resourceNameInput(value);
  if (!result.ok) throw validation(result.message);
  return result.name;
}
