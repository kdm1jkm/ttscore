import "server-only";

import { parseEventChange } from "../../../domain/event/events.ts";
import { CompetitionAccessCodeConflictError } from "../../competition/document-store.ts";
import {
  EventAccessCodeConflictError,
  type EventDocumentStore,
  type EventRecord,
  EventRevisionConflictError,
  type NewEventOwnedCompetitionRecord,
  type NewEventRecord,
} from "../../event/document-store.ts";
import { assertDatabaseSuccess, getSupabaseAdmin } from "./client.ts";
import {
  accessCodeFor,
  competitionRecord,
  eventRecord,
  type StoredEventAccessCode,
  type StoredEventRecord,
  type StoredOwnedCompetitionResult,
} from "./records.ts";

export class SupabaseEventDocumentStore implements EventDocumentStore {
  private readonly client: ReturnType<typeof getSupabaseAdmin>;

  constructor(client = getSupabaseAdmin()) {
    this.client = client;
  }

  async find(eventId: string): Promise<EventRecord | null> {
    const result = await this.client
      .from("events")
      .select("event_id,data,revision,created_at,updated_at")
      .eq("event_id", eventId)
      .maybeSingle<StoredEventRecord>();
    assertDatabaseSuccess(result.error, "행사를 읽지 못했습니다.");
    return result.data ? eventRecord(result.data) : null;
  }

  async findAccessCode(code: string) {
    const result = await this.client
      .from("event_access_codes")
      .select("access_code,access_mode,event_id")
      .eq("access_code", code)
      .maybeSingle<StoredEventAccessCode>();
    assertDatabaseSuccess(result.error, "행사를 읽지 못했습니다.");
    return result.data
      ? {
          code: result.data.access_code,
          eventId: result.data.event_id,
          mode: result.data.access_mode,
        }
      : null;
  }

  async findAccessCodes(eventId: string) {
    const result = await this.client
      .from("event_access_codes")
      .select("access_code,access_mode,event_id")
      .eq("event_id", eventId)
      .returns<StoredEventAccessCode[]>();
    assertDatabaseSuccess(result.error, "행사 공유 코드를 읽지 못했습니다.");
    return (result.data ?? []).map((row) => ({
      code: row.access_code,
      mode: row.access_mode,
    }));
  }

  async insert(input: NewEventRecord) {
    const result = await this.client
      .rpc("create_event_with_access_codes", {
        p_data: input.data,
        p_edit_code: accessCodeFor(input.accessCodes, "edit"),
        p_event_id: input.eventId,
        p_view_code: accessCodeFor(input.accessCodes, "view"),
      })
      .single<StoredEventRecord>();
    if (result.error?.code === "23505") {
      throw new EventAccessCodeConflictError();
    }
    assertDatabaseSuccess(result.error, "행사를 만들지 못했습니다.");
    return eventRecord(result.data);
  }

  async replace(
    eventId: string,
    eventCode: string,
    expectedRevision: number,
    data: unknown,
    change: Parameters<EventDocumentStore["replace"]>[4],
  ) {
    const result = await this.client
      .rpc("replace_event_document", {
        p_change: parseEventChange(change),
        p_data: data,
        p_event_code: eventCode,
        p_event_id: eventId,
        p_expected_revision: expectedRevision,
      })
      .maybeSingle<StoredEventRecord>();
    assertDatabaseSuccess(result.error, "행사를 저장하지 못했습니다.");
    return result.data ? eventRecord(result.data) : null;
  }

  async createOwnedCompetition(input: NewEventOwnedCompetitionRecord) {
    const owner = input.competition.ownership;
    if (owner.ownershipMode !== "event_owned") {
      throw new Error("행사 소속 대회는 event_owned여야 합니다.");
    }
    const result = await this.client
      .rpc("create_event_owned_competition", {
        p_competition_data: input.competition.data,
        p_competition_edit_code: accessCodeFor(
          input.competition.accessCodes,
          "edit",
        ),
        p_competition_id: input.competition.competitionId,
        p_competition_link: input.link,
        p_competition_view_code: accessCodeFor(
          input.competition.accessCodes,
          "view",
        ),
        p_event_edit_code: input.event.eventCode,
        p_event_id: input.event.eventId,
        p_expected_event_revision: input.event.expectedRevision,
        p_owner_event_name_snapshot: owner.ownerEventNameSnapshot,
        p_owner_event_view_code: owner.ownerEventViewCode,
      })
      .maybeSingle<StoredOwnedCompetitionResult>();
    if (result.error?.code === "23505") {
      throw new CompetitionAccessCodeConflictError();
    }
    assertDatabaseSuccess(result.error, "행사 소속 대회를 만들지 못했습니다.");
    if (!result.data) throw new EventRevisionConflictError();
    return {
      competition: competitionRecord(result.data.competition),
      event: eventRecord(result.data.event),
    };
  }
}

let eventDocumentStore: SupabaseEventDocumentStore | undefined;

export function getEventDocumentStore() {
  eventDocumentStore ??= new SupabaseEventDocumentStore();
  return eventDocumentStore;
}
