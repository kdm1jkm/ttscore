import "server-only";

import {
  type CompetitionRoomSummaryRecord,
  type NewRoomRecord,
  type RoomAccessCode,
  RoomAccessCodeConflictError,
  type RoomAccessRecord,
  type RoomDocumentStore,
  type RoomRecord,
} from "../../room/document-store.ts";
import { assertDatabaseSuccess, getSupabaseAdmin } from "./client.ts";
import {
  accessCodeFor,
  roomAccessMode,
  roomAccessRecord,
  roomRecord,
  type StoredRoomAccessCode,
  type StoredRoomRecord,
} from "./records.ts";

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
          input.metadata.schemaVersion === 4 ||
          input.metadata.schemaVersion === 5
            ? input.metadata.scheduleKind
            : "round_robin",
        p_ownership_mode:
          input.metadata.schemaVersion === 4 ||
          input.metadata.schemaVersion === 5
            ? input.metadata.ownershipMode
            : "standalone",
        p_owner_competition_id:
          input.metadata.schemaVersion === 4 ||
          input.metadata.schemaVersion === 5
            ? input.metadata.ownerCompetitionId
            : null,
        p_owner_competition_view_code:
          input.metadata.schemaVersion === 4 ||
          input.metadata.schemaVersion === 5
            ? input.metadata.ownerCompetitionViewCode
            : null,
        p_owner_competition_name_snapshot:
          input.metadata.schemaVersion === 4 ||
          input.metadata.schemaVersion === 5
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
  ) {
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
          document.metadata.schemaVersion === 4 ||
          document.metadata.schemaVersion === 5
            ? document.metadata.scheduleKind
            : "round_robin",
        p_ownership_mode:
          document.metadata.schemaVersion === 4 ||
          document.metadata.schemaVersion === 5
            ? document.metadata.ownershipMode
            : "standalone",
        p_owner_competition_id:
          document.metadata.schemaVersion === 4 ||
          document.metadata.schemaVersion === 5
            ? document.metadata.ownerCompetitionId
            : null,
        p_owner_competition_view_code:
          document.metadata.schemaVersion === 4 ||
          document.metadata.schemaVersion === 5
            ? document.metadata.ownerCompetitionViewCode
            : null,
        p_owner_competition_name_snapshot:
          document.metadata.schemaVersion === 4 ||
          document.metadata.schemaVersion === 5
            ? document.metadata.ownerCompetitionNameSnapshot
            : null,
      })
      .maybeSingle<StoredRoomRecord>();
    assertDatabaseSuccess(result.error, "경기방을 저장하지 못했습니다.");
    return result.data ? roomRecord(result.data) : null;
  }
}

let documentStore: SupabaseRoomDocumentStore | undefined;

export function getRoomDocumentStore() {
  documentStore ??= new SupabaseRoomDocumentStore();
  return documentStore;
}
