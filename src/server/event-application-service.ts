import type { EventSnapshot } from "../domain/event/types.ts";
import {
  type EventDocument,
  parseEventDocument,
  reorderEventCompetition,
} from "../domain/event/types.ts";
import { resourceNameInput } from "../domain/resource/ownership.ts";
import {
  EventAccessCodeConflictError,
  type EventDocumentStore,
  EventRevisionConflictError,
} from "./event-document-store.ts";
import type { EventSnapshotProjector } from "./event-snapshot-projector.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
} from "./ids.ts";

const maximumEventCreateAttempts = 8;

export type LoadedEvent = {
  access: "edit" | "view";
  code: string;
  document: EventDocument;
  realtimeKey: string;
  record: Awaited<ReturnType<EventDocumentStore["find"]>> & object;
};

export class EventApplicationService {
  private readonly dependencies: {
    createEventId?: () => string;
    createEventAccessCode?: () => string;
    snapshotProjector?: Pick<EventSnapshotProjector, "projectByCode">;
  };
  private readonly store: EventDocumentStore;

  constructor(
    store: EventDocumentStore,
    dependencies: {
      createEventId?: () => string;
      createEventAccessCode?: () => string;
      snapshotProjector?: Pick<EventSnapshotProjector, "projectByCode">;
    } = {},
  ) {
    this.store = store;
    this.dependencies = dependencies;
  }

  async createEvent(input: { name: string }) {
    const name = validName(input.name);
    for (let attempt = 0; attempt < maximumEventCreateAttempts; attempt += 1) {
      const editCode = this.createEventAccessCode();
      const viewCode = this.createEventAccessCode();
      if (editCode === viewCode) continue;
      try {
        const record = await this.store.insert({
          eventId: this.createEventId(),
          data: {
            schemaVersion: 1,
            event: { name },
            competitions: [],
          },
          accessCodes: [
            { code: editCode, mode: "edit" },
            { code: viewCode, mode: "view" },
          ],
        });
        return {
          editCode,
          eventId: record.eventId,
          record,
          viewCode,
        };
      } catch (error) {
        if (error instanceof EventAccessCodeConflictError) continue;
        throw error;
      }
    }
    throw new Error("행사 공유 코드를 만들지 못했습니다. 다시 시도해 주세요.");
  }

  async findEvent(eventCode: string): Promise<LoadedEvent | null> {
    const access = await this.resolveAccessCode(eventCode);
    if (!access) return null;
    const record = await this.store.find(access.eventId);
    if (!record) return null;
    return {
      access: access.mode,
      code: access.code,
      document: parseEventDocument(record.data),
      realtimeKey: record.eventId,
      record,
    };
  }

  async loadEventSnapshot(eventCode: string): Promise<EventSnapshot | null> {
    if (!this.dependencies.snapshotProjector) {
      throw new Error("행사 현황 저장소가 없습니다.");
    }
    return this.dependencies.snapshotProjector.projectByCode(eventCode);
  }

  async requireEventWriteTarget(eventCode: string) {
    const access = await this.resolveAccessCode(eventCode);
    if (!access) throw new Error("행사를 찾을 수 없습니다.");
    if (access.mode !== "edit") {
      throw new Error("읽기 전용 행사 링크입니다.");
    }
    return {
      eventId: access.eventId,
      eventCode: access.code,
      realtimeKey: access.eventId,
    };
  }

  async updateEventName(input: {
    eventCode: string;
    expectedRevision: number;
    name: string;
  }) {
    const target = await this.requireEventWriteTarget(input.eventCode);
    const record = await this.store.find(target.eventId);
    if (!record) throw new Error("행사를 찾을 수 없습니다.");
    const document = parseEventDocument(record.data);
    const next = parseEventDocument({
      ...document,
      event: { name: validName(input.name) },
    });
    const updated = await this.store.replace(
      target.eventId,
      target.eventCode,
      input.expectedRevision,
      next,
      { kind: "event.name-updated", name: next.event.name },
    );
    if (!updated) throw new EventRevisionConflictError();
    return updated;
  }

  async reorderCompetition(input: {
    eventCode: string;
    expectedRevision: number;
    competitionId: string;
    order: number;
  }) {
    const target = await this.requireEventWriteTarget(input.eventCode);
    const record = await this.store.find(target.eventId);
    if (!record) throw new Error("행사를 찾을 수 없습니다.");
    const document = parseEventDocument(record.data);
    const next = reorderEventCompetition(
      document,
      input.competitionId,
      input.order,
    );
    const updated = await this.store.replace(
      target.eventId,
      target.eventCode,
      input.expectedRevision,
      next,
      {
        kind: "event.competition-order-updated",
        competitionId: input.competitionId,
        order: input.order,
      },
    );
    if (!updated) throw new EventRevisionConflictError();
    return updated;
  }

  private async resolveAccessCode(code: string) {
    if (typeof code !== "string" || code.length !== 22) return null;
    return this.store.findAccessCode(code);
  }

  private createEventId() {
    return this.dependencies.createEventId?.() ?? createUuidV7String();
  }

  private createEventAccessCode() {
    return (
      this.dependencies.createEventAccessCode?.() ??
      uuidBytesToBase64Url(createUuidV7Bytes())
    );
  }
}

function validName(value: string) {
  const result = resourceNameInput(value);
  if (!result.ok) throw new Error(result.message);
  return result.name;
}
