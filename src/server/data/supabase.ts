import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { RoomAccessMode } from "../../domain/room-access.ts";
import {
  parseRoomRealtimeChange,
  type RoomRealtimeChange,
} from "../../domain/room-events.ts";
import {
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
  schema_version: 1 | 2 | 3;
  name: string;
  phase: "setup" | "league" | "completed";
  score_mode: "detailed" | "winner_only";
  handicap_enabled: boolean;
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

let adminClient: SupabaseClient | undefined;
let documentStore: SupabaseRoomDocumentStore | undefined;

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
  constructor(private readonly client = getSupabaseAdmin()) {}

  async find(roomId: string) {
    const result = await this.client
      .from("rooms")
      .select(
        "room_id,schema_version,name,phase,score_mode,handicap_enabled,data,revision,created_at,updated_at",
      )
      .eq("room_id", roomId)
      .maybeSingle<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 읽지 못했습니다.");
    return result.data ? roomRecord(result.data) : null;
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

export function getRoomDocumentStore() {
  documentStore ??= new SupabaseRoomDocumentStore();
  return documentStore;
}

export function requireSuccess(result: { error: { message: string } | null }) {
  assertDatabaseSuccess(result.error, "데이터를 저장하지 못했습니다.");
}

function roomRecord(row: StoredRoomRecord): RoomRecord {
  return {
    roomId: row.room_id,
    metadata: {
      schemaVersion: row.schema_version,
      name: row.name,
      phase: row.phase,
      scoreMode: row.score_mode,
      handicapEnabled: row.handicap_enabled,
    },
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
