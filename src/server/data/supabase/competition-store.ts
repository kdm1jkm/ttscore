import "server-only";

import { parseCompetitionChange } from "../../../domain/competition/events.ts";
import {
  CompetitionAccessCodeConflictError,
  type CompetitionDocumentStore,
  type CompetitionRecord,
  CompetitionRoomAccessCodeConflictError,
  type NewCompetitionRecord,
} from "../../competition/document-store.ts";
import { assertDatabaseSuccess, getSupabaseAdmin } from "./client.ts";
import {
  accessCodeFor,
  competitionRecord,
  roomRecord,
  type StoredCompetitionAccessCode,
  type StoredCompetitionRecord,
  type StoredCompetitionRuntimeResult,
} from "./records.ts";

export class SupabaseCompetitionDocumentStore
  implements CompetitionDocumentStore
{
  private readonly client: ReturnType<typeof getSupabaseAdmin>;

  constructor(client = getSupabaseAdmin()) {
    this.client = client;
  }

  async find(
    competitionId: string,
    options: { readonly signal?: AbortSignal } = {},
  ): Promise<CompetitionRecord | null> {
    const query = this.client
      .from("competitions")
      .select("competition_id,data,revision,created_at,updated_at")
      .eq("competition_id", competitionId);
    const result = await (options.signal
      ? query.abortSignal(options.signal)
      : query
    ).maybeSingle<StoredCompetitionRecord>();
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
            room.metadata.schemaVersion === 4 ||
            room.metadata.schemaVersion === 5
              ? room.metadata.ownerCompetitionId
              : null,
          ownerCompetitionNameSnapshot:
            room.metadata.schemaVersion === 4 ||
            room.metadata.schemaVersion === 5
              ? room.metadata.ownerCompetitionNameSnapshot
              : null,
          ownerCompetitionViewCode:
            room.metadata.schemaVersion === 4 ||
            room.metadata.schemaVersion === 5
              ? room.metadata.ownerCompetitionViewCode
              : null,
          ownershipMode:
            room.metadata.schemaVersion === 4 ||
            room.metadata.schemaVersion === 5
              ? room.metadata.ownershipMode
              : "standalone",
          phase: room.metadata.phase,
          roomId: room.roomId,
          scheduleKind:
            room.metadata.schemaVersion === 4 ||
            room.metadata.schemaVersion === 5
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

let competitionDocumentStore: SupabaseCompetitionDocumentStore | undefined;

export function getCompetitionDocumentStore() {
  competitionDocumentStore ??= new SupabaseCompetitionDocumentStore();
  return competitionDocumentStore;
}
