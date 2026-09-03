import type { CompetitionChange } from "../../domain/competition/events.ts";
import type { CompetitionOwnership } from "../../domain/resource/ownership.ts";
import type {
  NewCompetitionRoomRecord,
  RoomRecord,
} from "../room/document-store.ts";

export type CompetitionRecord = {
  competitionId: string;
  data: unknown;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CompetitionAccessCode = {
  code: string;
  mode: "edit" | "view";
};

export type CompetitionAccessRecord = CompetitionAccessCode & {
  competitionId: string;
};

export type NewCompetitionRecord = Pick<
  CompetitionRecord,
  "competitionId" | "data"
> & {
  ownership: CompetitionOwnership;
  accessCodes: CompetitionAccessCode[];
};

export class CompetitionAccessCodeConflictError extends Error {
  constructor() {
    super("대회 공유 코드가 이미 사용 중입니다.");
    this.name = "CompetitionAccessCodeConflictError";
  }
}

export class CompetitionRevisionConflictError extends Error {
  constructor() {
    super("대회 상태가 변경되었습니다. 다시 시도해 주세요.");
    this.name = "CompetitionRevisionConflictError";
  }
}

export class CompetitionRoomAccessCodeConflictError extends Error {
  constructor() {
    super("대회 경기방 공유 코드가 이미 사용 중입니다.");
    this.name = "CompetitionRoomAccessCodeConflictError";
  }
}

export interface CompetitionDocumentStore {
  find(
    competitionId: string,
    options?: { readonly signal?: AbortSignal },
  ): Promise<CompetitionRecord | null>;
  findAccessCode(code: string): Promise<CompetitionAccessRecord | null>;
  findAccessCodes(competitionId: string): Promise<CompetitionAccessCode[]>;
  insert(input: NewCompetitionRecord): Promise<CompetitionRecord>;
  replace(
    competitionId: string,
    competitionCode: string,
    expectedRevision: number,
    data: unknown,
    change: CompetitionChange,
  ): Promise<CompetitionRecord | null>;
  createRuntimeRooms(input: {
    competitionId: string;
    competitionCode: string;
    expectedRevision: number;
    data: unknown;
    rooms: NewCompetitionRoomRecord[];
  }): Promise<{ competition: CompetitionRecord; rooms: RoomRecord[] } | null>;
}
