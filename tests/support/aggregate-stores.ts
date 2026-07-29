import { parseCompetitionDocument } from "../../src/domain/competition/types.ts";
import { appendEventCompetition } from "../../src/domain/event/types.ts";
import {
  CompetitionAccessCodeConflictError,
  type CompetitionDocumentStore,
  type CompetitionRecord,
  type NewCompetitionRecord,
} from "../../src/server/competition/document-store.ts";
import {
  type EventDocumentStore,
  type EventRecord,
  EventRevisionConflictError,
  type NewEventOwnedCompetitionRecord,
  type NewEventRecord,
} from "../../src/server/event/document-store.ts";

export class MemoryEventStore implements EventDocumentStore {
  readonly records = new Map<string, EventRecord>();
  readonly accessCodes = new Map<
    string,
    { eventId: string; mode: "edit" | "view" }
  >();
  private competitionStore?: CompetitionDocumentStore;

  connectCompetitionStore(store: CompetitionDocumentStore) {
    this.competitionStore = store;
  }

  async find(eventId: string) {
    return this.records.get(eventId) ?? null;
  }

  async findAccessCode(code: string) {
    const access = this.accessCodes.get(code);
    return access ? { code, ...access } : null;
  }

  async findAccessCodes(eventId: string) {
    return [...this.accessCodes.entries()]
      .filter(([, access]) => access.eventId === eventId)
      .map(([code, access]) => ({ code, mode: access.mode }));
  }

  async insert(input: NewEventRecord) {
    const now = new Date();
    const record: EventRecord = {
      eventId: input.eventId,
      data: structuredClone(input.data),
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(input.eventId, record);
    for (const access of input.accessCodes) {
      if (this.accessCodes.has(access.code)) throw new Error("충돌");
      this.accessCodes.set(access.code, {
        eventId: input.eventId,
        mode: access.mode,
      });
    }
    return record;
  }

  async replace(
    eventId: string,
    eventCode: string,
    expectedRevision: number,
    data: unknown,
  ) {
    const access = this.accessCodes.get(eventCode);
    const current = this.records.get(eventId);
    if (!access || access.eventId !== eventId || access.mode !== "edit")
      return null;
    if (!current || current.revision !== expectedRevision) return null;
    const next = {
      ...current,
      data: structuredClone(data),
      revision: current.revision + 1,
      updatedAt: new Date(),
    };
    this.records.set(eventId, next);
    return next;
  }

  async createOwnedCompetition(input: NewEventOwnedCompetitionRecord) {
    const event = this.records.get(input.event.eventId);
    const access = this.accessCodes.get(input.event.eventCode);
    if (
      !event ||
      !access ||
      access.mode !== "edit" ||
      event.revision !== input.event.expectedRevision
    ) {
      throw new EventRevisionConflictError();
    }
    const nextDocument = appendEventCompetition(input.event.data, input.link);
    const now = new Date();
    const nextEvent = {
      ...event,
      data: nextDocument,
      revision: event.revision + 1,
      updatedAt: now,
    };
    this.records.set(event.eventId, nextEvent);
    const competition = {
      competitionId: input.competition.competitionId,
      data: structuredClone(input.competition.data),
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    if (this.competitionStore) {
      await this.competitionStore.insert({
        competitionId: input.competition.competitionId,
        data: input.competition.data,
        ownership: input.competition.ownership,
        accessCodes: input.competition.accessCodes,
      });
    }
    return {
      event: nextEvent,
      competition,
    };
  }
}

export class MemoryCompetitionStore implements CompetitionDocumentStore {
  readonly records = new Map<string, CompetitionRecord>();
  readonly accessCodes = new Map<
    string,
    { competitionId: string; mode: "edit" | "view" }
  >();

  async find(competitionId: string) {
    return this.records.get(competitionId) ?? null;
  }

  async findAccessCode(code: string) {
    const access = this.accessCodes.get(code);
    return access ? { code, ...access } : null;
  }

  async findAccessCodes(competitionId: string) {
    return [...this.accessCodes.entries()]
      .filter(([, access]) => access.competitionId === competitionId)
      .map(([code, access]) => ({ code, mode: access.mode }));
  }

  async insert(input: NewCompetitionRecord) {
    if (
      [...this.accessCodes.keys()].some((code) =>
        input.accessCodes.some((access) => access.code === code),
      )
    ) {
      throw new CompetitionAccessCodeConflictError();
    }
    const now = new Date();
    const record: CompetitionRecord = {
      competitionId: input.competitionId,
      data: structuredClone(input.data),
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(input.competitionId, record);
    for (const access of input.accessCodes) {
      this.accessCodes.set(access.code, {
        competitionId: input.competitionId,
        mode: access.mode,
      });
    }
    return record;
  }

  async replace(
    competitionId: string,
    competitionCode: string,
    expectedRevision: number,
    data: unknown,
  ) {
    const access = this.accessCodes.get(competitionCode);
    const current = this.records.get(competitionId);
    if (
      !access ||
      access.competitionId !== competitionId ||
      access.mode !== "edit"
    )
      return null;
    if (!current || current.revision !== expectedRevision) return null;
    const next = {
      ...current,
      data: structuredClone(data),
      revision: current.revision + 1,
      updatedAt: new Date(),
    };
    this.records.set(competitionId, next);
    parseCompetitionDocument(next.data);
    return next;
  }
}
