import {
  compileCompetitionDsl,
  parseCompetitionDslDraft,
} from "../domain/competition-dsl-compiler.ts";
import { createCompetitionDslTemplate } from "../domain/competition-dsl-templates.ts";
import type { CompetitionDslIssue } from "../domain/competition-dsl-types.ts";
import {
  type CompetitionDocument,
  createCompetitionCompiledDocument,
  createCompetitionDraftDocument,
  parseCompetitionDocument,
} from "../domain/competition-types.ts";
import { parseEventDocument } from "../domain/event-types.ts";
import { resourceNameInput } from "../domain/resource-ownership.ts";
import {
  CompetitionAccessCodeConflictError,
  type CompetitionDocumentStore,
  CompetitionRevisionConflictError,
} from "./competition-document-store.ts";
import { hashCompetitionDsl } from "./competition-dsl-hash.ts";
import type {
  EventDocumentStore,
  NewEventOwnedCompetitionRecord,
} from "./event-document-store.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
} from "./ids.ts";

const maximumCompetitionCreateAttempts = 8;

export class CompetitionDslValidationError extends Error {
  readonly issues: CompetitionDslIssue[];

  constructor(issues: CompetitionDslIssue[]) {
    super("대회 DSL이 실행 가능한 구조가 아닙니다.");
    this.name = "CompetitionDslValidationError";
    this.issues = issues;
  }
}

export type LoadedCompetition = {
  access: "edit" | "view";
  code: string;
  document: CompetitionDocument;
  realtimeKey: string;
  record: Awaited<ReturnType<CompetitionDocumentStore["find"]>> & object;
};

export class CompetitionApplicationService {
  private readonly dependencies: {
    createCompetitionId?: () => string;
    createCompetitionAccessCode?: () => string;
  };
  private readonly store: CompetitionDocumentStore;
  private readonly eventStore?: EventDocumentStore;

  constructor(
    store: CompetitionDocumentStore,
    eventStore?: EventDocumentStore,
    dependencies: {
      createCompetitionId?: () => string;
      createCompetitionAccessCode?: () => string;
    } = {},
  ) {
    this.store = store;
    this.eventStore = eventStore;
    this.dependencies = dependencies;
  }

  async createCompetition(input: { name: string; eventCode?: string }) {
    const name = validName(input.name);
    if (!input.eventCode) return this.createStandalone(name);
    if (!this.eventStore) {
      throw new Error("행사 대회를 만들 저장소가 없습니다.");
    }

    for (
      let attempt = 0;
      attempt < maximumCompetitionCreateAttempts;
      attempt += 1
    ) {
      const eventAccess = await this.eventStore.findAccessCode(input.eventCode);
      if (!eventAccess || eventAccess.mode !== "edit") {
        throw new Error("행사 편집 링크가 필요합니다.");
      }
      const eventRecord = await this.eventStore.find(eventAccess.eventId);
      if (!eventRecord) throw new Error("행사를 찾을 수 없습니다.");
      const eventDocument = parseEventDocument(eventRecord.data);
      const eventCodes = await this.eventStore.findAccessCodes(
        eventAccess.eventId,
      );
      const eventViewCode = eventCodes.find(
        (code) => code.mode === "view",
      )?.code;
      if (!eventViewCode) throw new Error("행사 읽기 링크가 없습니다.");

      const editCode = this.createCompetitionAccessCode();
      const viewCode = this.createCompetitionAccessCode();
      if (editCode === viewCode) continue;
      const competitionId = this.createCompetitionId();
      const ownership = {
        ownershipMode: "event_owned" as const,
        ownerEventId: eventAccess.eventId,
        ownerEventViewCode: eventViewCode,
        ownerEventNameSnapshot: eventDocument.event.name,
      };
      const data = createCompetitionDraftDocument({
        name,
        ownership,
        dsl: createCompetitionDslTemplate("round_robin_only"),
      });
      const link = {
        competitionId,
        competitionViewCode: viewCode,
        competitionNameSnapshot: name,
        order: nextCompetitionOrder(eventDocument),
      };
      const inputRecord: NewEventOwnedCompetitionRecord = {
        event: {
          eventId: eventAccess.eventId,
          eventCode: eventAccess.code,
          expectedRevision: eventRecord.revision,
          data: eventDocument,
        },
        competition: {
          competitionId,
          data,
          ownership,
          accessCodes: [
            { code: editCode, mode: "edit" },
            { code: viewCode, mode: "view" },
          ],
        },
        link,
      };
      try {
        const created =
          await this.eventStore.createOwnedCompetition(inputRecord);
        return {
          competitionId,
          competitionRevision: created.competition.revision,
          editCode,
          eventId: eventAccess.eventId,
          eventRevision: created.event.revision,
          viewCode,
        };
      } catch (error) {
        if (error instanceof CompetitionAccessCodeConflictError) continue;
        if (error instanceof CompetitionRevisionConflictError) continue;
        throw error;
      }
    }
    throw new Error("행사 대회를 만들지 못했습니다. 다시 시도해 주세요.");
  }

  async findCompetition(code: string): Promise<LoadedCompetition | null> {
    const access = await this.resolveAccessCode(code);
    if (!access) return null;
    const record = await this.store.find(access.competitionId);
    if (!record) return null;
    return {
      access: access.mode,
      code: access.code,
      document: parseCompetitionDocument(record.data),
      realtimeKey: record.competitionId,
      record,
    };
  }

  async requireCompetitionWriteTarget(code: string) {
    const access = await this.resolveAccessCode(code);
    if (!access) throw new Error("대회를 찾을 수 없습니다.");
    if (access.mode !== "edit") {
      throw new Error("읽기 전용 대회 링크입니다.");
    }
    return {
      competitionCode: access.code,
      competitionId: access.competitionId,
      realtimeKey: access.competitionId,
    };
  }

  async saveDslDraft(input: {
    competitionCode: string;
    expectedRevision: number;
    dslText: string;
  }) {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const current = await this.currentDocument(target.competitionId);
    const draft = parseCompetitionDslDraft(input.dslText);
    if (!draft.success) throw new CompetitionDslValidationError(draft.issues);
    const next = createCompetitionDraftDocument({
      name: current.competition.name,
      ownership: current.competition.ownership,
      dsl: draft.data,
    });
    return this.replace(target, input.expectedRevision, next, {
      kind: "competition.dsl-draft-saved",
      status: "draft",
    });
  }

  async compileDsl(input: {
    competitionCode: string;
    expectedRevision: number;
    dslText: string;
  }) {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const current = await this.currentDocument(target.competitionId);
    const compiled = compileCompetitionDsl(input.dslText);
    if (!compiled.success) {
      throw new CompetitionDslValidationError(compiled.issues);
    }
    const next = createCompetitionCompiledDocument({
      name: current.competition.name,
      ownership: current.competition.ownership,
      dsl: compiled.data.dsl,
      canonicalJson: compiled.data.canonicalJson,
      ir: compiled.data.ir,
      hash: hashCompetitionDsl(compiled.data.canonicalJson),
    });
    return this.replace(target, input.expectedRevision, next, {
      kind: "competition.dsl-compiled",
      status: "compiled",
    });
  }

  async updateCompetitionName(input: {
    competitionCode: string;
    expectedRevision: number;
    name: string;
  }) {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const current = await this.currentDocument(target.competitionId);
    const name = validName(input.name);
    const next = {
      ...current,
      competition: { ...current.competition, name },
    };
    const parsed = parseCompetitionDocument(next);
    return this.replace(target, input.expectedRevision, parsed, {
      kind: "competition.name-updated",
      name,
    });
  }

  private async createStandalone(name: string) {
    for (
      let attempt = 0;
      attempt < maximumCompetitionCreateAttempts;
      attempt += 1
    ) {
      const editCode = this.createCompetitionAccessCode();
      const viewCode = this.createCompetitionAccessCode();
      if (editCode === viewCode) continue;
      try {
        const record = await this.store.insert({
          competitionId: this.createCompetitionId(),
          data: createCompetitionDraftDocument({
            name,
            ownership: { ownershipMode: "standalone" },
            dsl: createCompetitionDslTemplate("round_robin_only"),
          }),
          ownership: { ownershipMode: "standalone" },
          accessCodes: [
            { code: editCode, mode: "edit" },
            { code: viewCode, mode: "view" },
          ],
        });
        return {
          competitionId: record.competitionId,
          editCode,
          record,
          viewCode,
        };
      } catch (error) {
        if (error instanceof CompetitionAccessCodeConflictError) continue;
        throw error;
      }
    }
    throw new Error("대회 공유 코드를 만들지 못했습니다. 다시 시도해 주세요.");
  }

  private async currentDocument(competitionId: string) {
    const record = await this.store.find(competitionId);
    if (!record) throw new Error("대회를 찾을 수 없습니다.");
    return parseCompetitionDocument(record.data);
  }

  private async replace(
    target: { competitionCode: string; competitionId: string },
    expectedRevision: number,
    document: CompetitionDocument,
    change: Parameters<CompetitionDocumentStore["replace"]>[4],
  ) {
    const record = await this.store.replace(
      target.competitionId,
      target.competitionCode,
      expectedRevision,
      document,
      change,
    );
    if (!record) throw new CompetitionRevisionConflictError();
    return record;
  }

  private async resolveAccessCode(code: string) {
    if (typeof code !== "string" || code.length !== 22) return null;
    return this.store.findAccessCode(code);
  }

  private createCompetitionId() {
    return this.dependencies.createCompetitionId?.() ?? createUuidV7String();
  }

  private createCompetitionAccessCode() {
    return (
      this.dependencies.createCompetitionAccessCode?.() ??
      uuidBytesToBase64Url(createUuidV7Bytes())
    );
  }
}

function validName(value: string) {
  const result = resourceNameInput(value);
  if (!result.ok) throw new Error(result.message);
  return result.name;
}

function nextCompetitionOrder(document: {
  competitions: Array<{ order: number }>;
}) {
  return (
    document.competitions.reduce(
      (maximum, candidate) => Math.max(maximum, candidate.order),
      -1,
    ) + 1
  );
}
