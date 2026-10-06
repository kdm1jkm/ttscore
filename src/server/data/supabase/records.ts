import type { RoomAccessMode } from "../../../domain/room/access.ts";
import type { CompetitionRecord } from "../../competition/document-store.ts";
import type { EventRecord } from "../../event/document-store.ts";
import type {
  RoomAccessCode,
  RoomAccessRecord,
  RoomRecord,
} from "../../room/document-store.ts";

export type StoredRoomRecord = {
  room_id: string;
  schema_version: 1 | 2 | 3 | 4 | 5;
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

export type StoredRoomAccessCode = {
  access_code: string;
  access_mode: RoomAccessMode;
  room_id: string;
};

export type StoredEventRecord = {
  event_id: string;
  data: unknown;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type StoredEventAccessCode = {
  access_code: string;
  access_mode: "edit" | "view";
  event_id: string;
};

export type StoredCompetitionRecord = {
  competition_id: string;
  data: unknown;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type StoredCompetitionAccessCode = {
  access_code: string;
  access_mode: "edit" | "view";
  competition_id: string;
};

export type StoredOwnedCompetitionResult = {
  event: StoredEventRecord;
  competition: StoredCompetitionRecord;
};

export type StoredCompetitionRuntimeResult = {
  competition: StoredCompetitionRecord;
  rooms: StoredRoomRecord[];
};

export function roomRecord(row: StoredRoomRecord): RoomRecord {
  const metadata =
    row.schema_version === 4 || row.schema_version === 5
      ? {
          schemaVersion: row.schema_version,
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

export function eventRecord(row: StoredEventRecord): EventRecord {
  return {
    eventId: row.event_id,
    data: row.data,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function competitionRecord(
  row: StoredCompetitionRecord,
): CompetitionRecord {
  return {
    competitionId: row.competition_id,
    data: row.data,
    revision: Number(row.revision),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function roomAccessRecord(row: StoredRoomAccessCode): RoomAccessRecord {
  return {
    code: row.access_code,
    mode: roomAccessMode(row.access_mode),
    roomId: row.room_id,
  };
}

export function roomAccessMode(value: RoomAccessMode): RoomAccessMode {
  if (value !== "edit" && value !== "view") {
    throw new Error("저장된 공유 코드 권한이 올바르지 않습니다.");
  }
  return value;
}

export function accessCodeFor(
  accessCodes: RoomAccessCode[],
  mode: RoomAccessMode,
) {
  const accessCode = accessCodes.find((candidate) => candidate.mode === mode);
  if (!accessCode) {
    throw new Error("필수 공유 코드가 없습니다.");
  }
  return accessCode.code;
}
