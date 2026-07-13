import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { RoomDocumentStore, RoomRecord } from "./room-document-store.ts";

type StoredRoomRecord = {
  room_id: string;
  data: unknown;
  revision: number;
  created_at: string;
  updated_at: string;
};

let adminClient: SupabaseClient | undefined;
let documentStore: SupabaseRoomDocumentStore | undefined;

export function getSupabaseAdmin() {
  if (adminClient) return adminClient;
  adminClient = createClient(
    requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
    requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return adminClient;
}

export class SupabaseRoomDocumentStore implements RoomDocumentStore {
  constructor(private readonly client = getSupabaseAdmin()) {}

  async find(roomId: string) {
    const result = await this.client
      .from("rooms")
      .select("room_id,data,revision,created_at,updated_at")
      .eq("room_id", roomId)
      .maybeSingle<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 읽지 못했습니다.");
    return result.data ? roomRecord(result.data) : null;
  }

  async insert(roomId: string, data: unknown) {
    const result = await this.client
      .from("rooms")
      .insert({ data, room_id: roomId })
      .select("room_id,data,revision,created_at,updated_at")
      .single<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 만들지 못했습니다.");
    return roomRecord(result.data);
  }

  async replace(roomId: string, expectedRevision: number, data: unknown) {
    const result = await this.client
      .rpc("replace_room_document", {
        p_data: data,
        p_expected_revision: expectedRevision,
        p_room_id: roomId,
      })
      .maybeSingle<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 저장하지 못했습니다.");
    return result.data ? roomRecord(result.data) : null;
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
    data: row.data,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function assertDatabaseSuccess(
  error: { message: string } | null,
  message: string,
): asserts error is null {
  if (error) throw new Error(message, { cause: error });
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
