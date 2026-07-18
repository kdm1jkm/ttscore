import type { CompetitionChange } from "../domain/competition-events.ts";
import type { CompetitionOwnership } from "../domain/resource-ownership.ts";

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

export interface CompetitionDocumentStore {
  find(competitionId: string): Promise<CompetitionRecord | null>;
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
}
