import type { EventChange } from "../../domain/event/events.ts";
import type {
  EventCompetitionLink,
  EventDocument,
} from "../../domain/event/types.ts";
import type { CompetitionOwnership } from "../../domain/resource/ownership.ts";
import type { CompetitionRecord } from "../competition/document-store.ts";

export type EventRecord = {
  eventId: string;
  data: unknown;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type EventAccessCode = {
  code: string;
  mode: "edit" | "view";
};

export type EventAccessRecord = EventAccessCode & {
  eventId: string;
};

export type NewEventRecord = Pick<EventRecord, "data" | "eventId"> & {
  accessCodes: EventAccessCode[];
};

export type NewEventOwnedCompetitionRecord = {
  event: {
    eventId: string;
    eventCode: string;
    expectedRevision: number;
    data: EventDocument;
  };
  competition: {
    competitionId: string;
    data: unknown;
    ownership: CompetitionOwnership;
    accessCodes: Array<{ code: string; mode: "edit" | "view" }>;
  };
  link: EventCompetitionLink;
};

export class EventAccessCodeConflictError extends Error {
  constructor() {
    super("행사 공유 코드가 이미 사용 중입니다.");
    this.name = "EventAccessCodeConflictError";
  }
}

export class EventRevisionConflictError extends Error {
  constructor() {
    super("행사 상태가 변경되었습니다. 다시 시도해 주세요.");
    this.name = "EventRevisionConflictError";
  }
}

export interface EventDocumentStore {
  find(eventId: string): Promise<EventRecord | null>;
  findAccessCode(code: string): Promise<EventAccessRecord | null>;
  findAccessCodes(eventId: string): Promise<EventAccessCode[]>;
  insert(input: NewEventRecord): Promise<EventRecord>;
  replace(
    eventId: string,
    eventCode: string,
    expectedRevision: number,
    data: unknown,
    change: EventChange,
  ): Promise<EventRecord | null>;
  createOwnedCompetition(
    input: NewEventOwnedCompetitionRecord,
  ): Promise<{ event: EventRecord; competition: CompetitionRecord }>;
}
