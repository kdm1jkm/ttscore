import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseCompetitionChange } from "../../domain/competition-events.ts";
import { parseEventChange } from "../../domain/event-events.ts";
import type { RoomAccessMode } from "../../domain/room-access.ts";
import {
  parseRoomRealtimeChange,
  type RoomRealtimeChange,
} from "../../domain/room-events.ts";
import {
  CompetitionAccessCodeConflictError,
  type CompetitionDocumentStore,
  type CompetitionRecord,
  CompetitionRoomAccessCodeConflictError,
  type NewCompetitionRecord,
} from "../competition-document-store.ts";
import {
  EventAccessCodeConflictError,
  type EventDocumentStore,
  type EventRecord,
  EventRevisionConflictError,
  type NewEventOwnedCompetitionRecord,
  type NewEventRecord,
} from "../event-document-store.ts";
import {
  type CompetitionRoomSummaryRecord,
  type NewRoomRecord,
  type RoomAccessCode,
  RoomAccessCodeConflictError,
  type RoomAccessRecord,
  type RoomDocumentStore,
  type RoomRecord,
} from "../room-document-store.ts";
import { tryPublishRoomChange } from "./realtime-broadcast.ts";

type StoredRoomRecord = {
  room_id: string;
  schema_version: 1 | 2 | 3 | 4;
  name: string;
  phase: "setup" | "league" | "completed";
  score_mode: "detailed" | "winner_only";
  handicap_enabled: boolean;
  schedule_kind: "round_robin" | "single_elimination";
  ownership_mode: "standalone" | "competition_owned";
  owner_competition_id: string | null;
  owner_competition_view_code: string | null;
  owner_competition_name_snapshot: string | null;
  data: unknown;
  revision: number;
  created_at: string;
  updated_at: string;
};

type StoredRoomAccessCode = {
  access_code: string;
  access_mode: RoomAccessMode;
  room_id: string;
};

type StoredEventRecord = {
  event_id: string;
  data: unknown;
  revision: number;
  created_at: string;
  updated_at: string;
};

type StoredEventAccessCode = {
  access_code: string;
  access_mode: "edit" | "view";
  event_id: string;
};

type StoredCompetitionRecord = {
  competition_id: string;
  data: unknown;
  revision: number;
  created_at: string;
  updated_at: string;
};

type StoredCompetitionAccessCode = {
  access_code: string;
  access_mode: "edit" | "view";
  competition_id: string;
};

type StoredOwnedCompetitionResult = {
  event: StoredEventRecord;
  competition: StoredCompetitionRecord;
};

type StoredCompetitionRuntimeResult = {
  competition: StoredCompetitionRecord;
  rooms: StoredRoomRecord[];
};

let adminClient: SupabaseClient | undefined;
let documentStore: SupabaseRoomDocumentStore | undefined;
let eventDocumentStore: SupabaseEventDocumentStore | undefined;
let competitionDocumentStore: SupabaseCompetitionDocumentStore | undefined;

export function getSupabaseAdmin() {
  if (adminClient) return adminClient;
  adminClient = createClient(
    requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
    requiredEnvironment("SUPABASE_SECRET_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return adminClient;
}

export class SupabaseRoomDocumentStore implements RoomDocumentStore {
  private readonly client: ReturnType<typeof getSupabaseAdmin>;

  constructor(client = getSupabaseAdmin()) {
    this.client = client;
  }

  async find(roomId: string) {
    const result = await this.client
      .from("rooms")
      .select(
        "room_id,schema_version,name,phase,score_mode,handicap_enabled,schedule_kind,ownership_mode,owner_competition_id,owner_competition_view_code,owner_competition_name_snapshot,data,revision,created_at,updated_at",
      )
      .eq("room_id", roomId)
      .maybeSingle<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 읽지 못했습니다.");
    return result.data ? roomRecord(result.data) : null;
  }

  async findByCompetitionId(
    competitionId: string,
  ): Promise<CompetitionRoomSummaryRecord[]> {
    const result = await this.client
      .from("rooms")
      .select("room_id,phase,ownership_mode,owner_competition_id")
      .eq("ownership_mode", "competition_owned")
      .eq("owner_competition_id", competitionId)
      .returns<
        Array<{
          room_id: string;
          phase: "setup" | "league" | "completed";
          ownership_mode: "standalone" | "competition_owned";
          owner_competition_id: string | null;
        }>
      >();
    assertDatabaseSuccess(result.error, "대회 경기방 현황을 읽지 못했습니다.");
    return (result.data ?? []).map((row) => ({
      roomId: row.room_id,
      phase: row.phase,
      ownershipMode: row.ownership_mode,
      ownerCompetitionId: row.owner_competition_id,
    }));
  }

  async findAccessCode(code: string): Promise<RoomAccessRecord | null> {
    const result = await this.client
      .from("room_access_codes")
      .select("access_code,access_mode,room_id")
      .eq("access_code", code)
      .maybeSingle<StoredRoomAccessCode>();
    assertDatabaseSuccess(result.error, "경기방을 읽지 못했습니다.");
    return result.data ? roomAccessRecord(result.data) : null;
  }

  async findAccessCodes(roomId: string): Promise<RoomAccessCode[]> {
    const result = await this.client
      .from("room_access_codes")
      .select("access_code,access_mode,room_id")
      .eq("room_id", roomId)
      .returns<StoredRoomAccessCode[]>();
    assertDatabaseSuccess(result.error, "경기방을 읽지 못했습니다.");
    return (result.data ?? []).map((row) => ({
      code: row.access_code,
      mode: roomAccessMode(row.access_mode),
    }));
  }

  async insert(input: NewRoomRecord) {
    const result = await this.client
      .rpc("create_room_with_access_codes", {
        p_data: input.data,
        p_edit_code: accessCodeFor(input.accessCodes, "edit"),
        p_handicap_enabled: input.metadata.handicapEnabled,
        p_name: input.metadata.name,
        p_phase: input.metadata.phase,
        p_room_id: input.roomId,
        p_schema_version: input.metadata.schemaVersion,
        p_score_mode: input.metadata.scoreMode,
        p_schedule_kind:
          input.metadata.schemaVersion === 4
            ? input.metadata.scheduleKind
            : "round_robin",
        p_ownership_mode:
          input.metadata.schemaVersion === 4
            ? input.metadata.ownershipMode
            : "standalone",
        p_owner_competition_id:
          input.metadata.schemaVersion === 4
            ? input.metadata.ownerCompetitionId
            : null,
        p_owner_competition_view_code:
          input.metadata.schemaVersion === 4
            ? input.metadata.ownerCompetitionViewCode
            : null,
        p_owner_competition_name_snapshot:
          input.metadata.schemaVersion === 4
            ? input.metadata.ownerCompetitionNameSnapshot
            : null,
        p_view_code: accessCodeFor(input.accessCodes, "view"),
      })
      .single<StoredRoomRecord>();
    if (result.error?.code === "23505") {
      throw new RoomAccessCodeConflictError();
    }
    assertDatabaseSuccess(result.error, "경기방을 만들지 못했습니다.");
    return roomRecord(result.data);
  }

  async replace(
    roomId: string,
    roomCode: string,
    expectedRevision: number,
    document: Pick<RoomRecord, "data" | "metadata">,
    change: RoomRealtimeChange,
  ) {
    const parsedChange = parseRoomRealtimeChange(change);
    const result = await this.client
      .rpc("replace_room_document", {
        p_data: document.data,
        p_expected_revision: expectedRevision,
        p_handicap_enabled: document.metadata.handicapEnabled,
        p_name: document.metadata.name,
        p_phase: document.metadata.phase,
        p_room_code: roomCode,
        p_room_id: roomId,
        p_schema_version: document.metadata.schemaVersion,
        p_score_mode: document.metadata.scoreMode,
        p_schedule_kind:
          document.metadata.schemaVersion === 4
            ? document.metadata.scheduleKind
            : "round_robin",
        p_ownership_mode:
          document.metadata.schemaVersion === 4
            ? document.metadata.ownershipMode
            : "standalone",
        p_owner_competition_id:
          document.metadata.schemaVersion === 4
            ? document.metadata.ownerCompetitionId
            : null,
        p_owner_competition_view_code:
          document.metadata.schemaVersion === 4
            ? document.metadata.ownerCompetitionViewCode
            : null,
        p_owner_competition_name_snapshot:
          document.metadata.schemaVersion === 4
            ? document.metadata.ownerCompetitionNameSnapshot
            : null,
      })
      .maybeSingle<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 저장하지 못했습니다.");
    const saved = result.data ? roomRecord(result.data) : null;
    if (saved) {
      await tryPublishRoomChange(roomCode, saved.revision, parsedChange);
    }
    return saved;
  }
}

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

export class SupabaseCompetitionDocumentStore
  implements CompetitionDocumentStore
{
  private readonly client: ReturnType<typeof getSupabaseAdmin>;

  constructor(client = getSupabaseAdmin()) {
    this.client = client;
  }

  async find(competitionId: string): Promise<CompetitionRecord | null> {
    const result = await this.client
      .from("competitions")
      .select("competition_id,data,revision,created_at,updated_at")
      .eq("competition_id", competitionId)
      .maybeSingle<StoredCompetitionRecord>();
    assertDatabaseSuccess(result.error, "대회를 읽지 못했습니다.");
    return result.data ? competitionRecord(result.data) : null;
  }

  async findAccessCode(code: string) {
    const result = await this.client
      .from("competition_access_codes")
      .select("access_code,access_mode,competition_id")
      .eq("access_code", code)
      .maybeSingle<StoredCompetitionAccessCode>();
    assertDatabaseSuccess(result.error, "대회를 읽지 못했습니다.");
    return result.data
      ? {
          code: result.data.access_code,
          competitionId: result.data.competition_id,
          mode: result.data.access_mode,
        }
      : null;
  }

  async findAccessCodes(competitionId: string) {
    const result = await this.client
      .from("competition_access_codes")
      .select("access_code,access_mode,competition_id")
      .eq("competition_id", competitionId)
      .returns<StoredCompetitionAccessCode[]>();
    assertDatabaseSuccess(result.error, "대회 공유 코드를 읽지 못했습니다.");
    return (result.data ?? []).map((row) => ({
      code: row.access_code,
      mode: row.access_mode,
    }));
  }

  async insert(input: NewCompetitionRecord) {
    const ownership = input.ownership;
    const result = await this.client
      .rpc("create_competition_with_access_codes", {
        p_competition_id: input.competitionId,
        p_data: input.data,
        p_edit_code: accessCodeFor(input.accessCodes, "edit"),
        p_owner_event_id:
          ownership.ownershipMode === "event_owned"
            ? ownership.ownerEventId
            : null,
        p_owner_event_name_snapshot:
          ownership.ownershipMode === "event_owned"
            ? ownership.ownerEventNameSnapshot
            : null,
        p_owner_event_view_code:
          ownership.ownershipMode === "event_owned"
            ? ownership.ownerEventViewCode
            : null,
        p_ownership_mode: ownership.ownershipMode,
        p_view_code: accessCodeFor(input.accessCodes, "view"),
      })
      .single<StoredCompetitionRecord>();
    if (result.error?.code === "23505") {
      throw new CompetitionAccessCodeConflictError();
    }
    assertDatabaseSuccess(result.error, "대회를 만들지 못했습니다.");
    return competitionRecord(result.data);
  }

  async replace(
    competitionId: string,
    competitionCode: string,
    expectedRevision: number,
    data: unknown,
    change: Parameters<CompetitionDocumentStore["replace"]>[4],
  ) {
    const result = await this.client
      .rpc("replace_competition_document", {
        p_change: parseCompetitionChange(change),
        p_competition_code: competitionCode,
        p_competition_id: competitionId,
        p_data: data,
        p_expected_revision: expectedRevision,
      })
      .maybeSingle<StoredCompetitionRecord>();
    assertDatabaseSuccess(result.error, "대회를 저장하지 못했습니다.");
    return result.data ? competitionRecord(result.data) : null;
  }

  async createRuntimeRooms(
    input: Parameters<CompetitionDocumentStore["createRuntimeRooms"]>[0],
  ) {
    const result = await this.client
      .rpc("create_competition_runtime_rooms", {
        p_competition_code: input.competitionCode,
        p_competition_id: input.competitionId,
        p_data: input.data,
        p_expected_revision: input.expectedRevision,
        p_rooms: input.rooms.map((room) => ({
          data: room.data,
          editCode: accessCodeFor(room.accessCodes, "edit"),
          handicapEnabled: room.metadata.handicapEnabled,
          name: room.metadata.name,
          nodeKey: room.nodeKey,
          ownerCompetitionId:
            room.metadata.schemaVersion === 4
              ? room.metadata.ownerCompetitionId
              : null,
          ownerCompetitionNameSnapshot:
            room.metadata.schemaVersion === 4
              ? room.metadata.ownerCompetitionNameSnapshot
              : null,
          ownerCompetitionViewCode:
            room.metadata.schemaVersion === 4
              ? room.metadata.ownerCompetitionViewCode
              : null,
          ownershipMode:
            room.metadata.schemaVersion === 4
              ? room.metadata.ownershipMode
              : "standalone",
          phase: room.metadata.phase,
          roomId: room.roomId,
          scheduleKind:
            room.metadata.schemaVersion === 4
              ? room.metadata.scheduleKind
              : "round_robin",
          schemaVersion: room.metadata.schemaVersion,
          scoreMode: room.metadata.scoreMode,
          viewCode: accessCodeFor(room.accessCodes, "view"),
        })),
      })
      .maybeSingle<StoredCompetitionRuntimeResult>();
    if (result.error?.code === "23505") {
      throw new CompetitionRoomAccessCodeConflictError();
    }
    assertDatabaseSuccess(result.error, "대회 경기방을 만들지 못했습니다.");
    if (!result.data) return null;
    return {
      competition: competitionRecord(result.data.competition),
      rooms: result.data.rooms.map(roomRecord),
    };
  }
}

export function getRoomDocumentStore() {
  documentStore ??= new SupabaseRoomDocumentStore();
  return documentStore;
}

export function getEventDocumentStore() {
  eventDocumentStore ??= new SupabaseEventDocumentStore();
  return eventDocumentStore;
}

export function getCompetitionDocumentStore() {
  competitionDocumentStore ??= new SupabaseCompetitionDocumentStore();
  return competitionDocumentStore;
}

export function requireSuccess(result: { error: { message: string } | null }) {
  assertDatabaseSuccess(result.error, "데이터를 저장하지 못했습니다.");
}

function roomRecord(row: StoredRoomRecord): RoomRecord {
  const metadata =
    row.schema_version === 4
      ? {
          schemaVersion: 4 as const,
          name: row.name,
          phase: row.phase,
          scoreMode: row.score_mode,
          handicapEnabled: row.handicap_enabled,
          scheduleKind: row.schedule_kind,
          ownershipMode: row.ownership_mode,
          ownerCompetitionId: row.owner_competition_id,
          ownerCompetitionViewCode: row.owner_competition_view_code,
          ownerCompetitionNameSnapshot: row.owner_competition_name_snapshot,
        }
      : {
          schemaVersion: row.schema_version,
          name: row.name,
          phase: row.phase,
          scoreMode: row.score_mode,
          handicapEnabled: row.handicap_enabled,
        };
  return {
    roomId: row.room_id,
    metadata,
    data: row.data,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function eventRecord(row: StoredEventRecord): EventRecord {
  return {
    eventId: row.event_id,
    data: row.data,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function competitionRecord(row: StoredCompetitionRecord): CompetitionRecord {
  return {
    competitionId: row.competition_id,
    data: row.data,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function roomAccessRecord(row: StoredRoomAccessCode): RoomAccessRecord {
  return {
    code: row.access_code,
    mode: roomAccessMode(row.access_mode),
    roomId: row.room_id,
  };
}

function roomAccessMode(value: RoomAccessMode): RoomAccessMode {
  if (value !== "edit" && value !== "view") {
    throw new Error("저장된 공유 코드 권한이 올바르지 않습니다.");
  }
  return value;
}

function accessCodeFor(accessCodes: RoomAccessCode[], mode: RoomAccessMode) {
  const accessCode = accessCodes.find((candidate) => candidate.mode === mode);
  if (!accessCode) {
    throw new Error("필수 공유 코드가 없습니다.");
  }
  return accessCode.code;
}

function assertDatabaseSuccess(
  error: { code?: string; message: string } | null,
  message: string,
): asserts error is null {
  if (error) throw new Error(message, { cause: error });
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
