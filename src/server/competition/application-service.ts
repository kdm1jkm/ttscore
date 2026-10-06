import {
  applyCompetitionRoomResult,
  CompetitionAdvancementConflictError,
  deriveCompetitionRoomResult,
  markCompetitionRoomCreated,
  resolveReadyCompetitionNodes,
} from "../../domain/competition/advancement.ts";
import { compileCompetitionDsl } from "../../domain/competition/dsl/compiler.ts";
import { parseCompetitionDslDraft } from "../../domain/competition/dsl/parser.ts";
import { createCompetitionDslTemplate } from "../../domain/competition/dsl/templates.ts";
import type { CompetitionDslIssue } from "../../domain/competition/dsl/types.ts";
import {
  type CompetitionRuntime,
  createCompetitionRuntimeTree,
  runtimeNode,
} from "../../domain/competition/tree.ts";
import {
  type CompetitionDocument,
  type CompetitionEntry,
  competitionEntrySchema,
  createCompetitionCompiledDocument,
  createCompetitionDraftDocument,
  parseCompetitionDocument,
} from "../../domain/competition/types.ts";
import { parseEventDocument } from "../../domain/event/types.ts";
import {
  resourceNameInput,
  roomOwnershipSchema,
} from "../../domain/resource/ownership.ts";
import { roomOwnership } from "../../domain/room/document.ts";
import { decodeStoredRoomDocument } from "../../domain/room/document-codec.ts";
import type {
  EventDocumentStore,
  NewEventOwnedCompetitionRecord,
} from "../event/document-store.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
} from "../ids.ts";
import {
  type CompetitionRoomRecordInput,
  createCompetitionRoomRecord,
} from "../room/competition-room-record.ts";
import type {
  NewCompetitionRoomRecord,
  RoomDocumentStore,
} from "../room/document-store.ts";
import {
  CompetitionAccessCodeConflictError,
  type CompetitionDocumentStore,
  type CompetitionRecord,
  CompetitionRevisionConflictError,
  CompetitionRoomAccessCodeConflictError,
} from "./document-store.ts";
import { hashCompetitionDsl } from "./dsl-hash.ts";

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

export type CompetitionMutationRecord = CompetitionRecord & {
  readonly ownerEventId?: string;
};

export class CompetitionApplicationService {
  private readonly dependencies: {
    createCompetitionId?: () => string;
    createCompetitionAccessCode?: () => string;
    createCompetitionRoomRecord?: (
      input: CompetitionRoomRecordInput,
    ) => NewCompetitionRoomRecord;
  };
  private readonly store: CompetitionDocumentStore;
  private readonly eventStore?: EventDocumentStore;
  private readonly roomStore?: RoomDocumentStore;

  constructor(
    store: CompetitionDocumentStore,
    eventStore?: EventDocumentStore,
    dependencies: {
      createCompetitionId?: () => string;
      createCompetitionAccessCode?: () => string;
      createCompetitionRoomRecord?: (
        input: CompetitionRoomRecordInput,
      ) => NewCompetitionRoomRecord;
      roomStore?: RoomDocumentStore;
    } = {},
  ) {
    this.store = store;
    this.eventStore = eventStore;
    this.roomStore = dependencies.roomStore;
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
  }): Promise<CompetitionMutationRecord> {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const current = await this.currentDocument(target.competitionId);
    if (current.status === "compiled" && current.runtime) {
      throw new Error("대회가 시작된 뒤에는 DSL을 변경할 수 없습니다.");
    }
    const draft = parseCompetitionDslDraft(input.dslText);
    if (!draft.success) throw new CompetitionDslValidationError(draft.issues);
    const next = createCompetitionDraftDocument({
      name: current.competition.name,
      ownership: current.competition.ownership,
      dsl: draft.data,
      entries: current.entries,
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
  }): Promise<CompetitionMutationRecord> {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const current = await this.currentDocument(target.competitionId);
    if (current.status === "compiled" && current.runtime) {
      throw new Error("대회가 시작된 뒤에는 DSL을 변경할 수 없습니다.");
    }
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
      entries: current.entries,
    });
    return this.replace(target, input.expectedRevision, next, {
      kind: "competition.dsl-compiled",
      status: "compiled",
    });
  }

  async setCompetitionEntries(input: {
    competitionCode: string;
    expectedRevision: number;
    entries: CompetitionEntry[];
  }): Promise<CompetitionMutationRecord> {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const current = await this.currentDocument(target.competitionId);
    if (current.status === "compiled" && current.runtime) {
      throw new Error("대회가 시작된 뒤에는 참가자를 변경할 수 없습니다.");
    }
    const entries = validateCompetitionEntries(input.entries);
    const next = parseCompetitionDocument({ ...current, entries });
    return this.replace(target, input.expectedRevision, next, {
      kind: "competition.entries-updated",
      entryIds: entries.map((entry) => entry.id),
    });
  }

  async startCompetition(input: {
    competitionCode: string;
    expectedRevision: number;
  }): Promise<CompetitionMutationRecord> {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const currentRecord = await this.currentRecord(target.competitionId);
    const current = parseCompetitionDocument(currentRecord.data);
    if (current.status !== "compiled") {
      throw new Error("실행 가능한 DSL을 먼저 적용해야 합니다.");
    }
    if (current.runtime) return projectCompetitionMutationRecord(currentRecord);

    const viewCode = await this.competitionViewCode(target.competitionId);
    const runtime = createCompetitionRuntimeTree({
      dslHash: current.hash,
      ir: current.ir,
    });
    const resolved = resolveReadyCompetitionNodes({
      runtime,
      ir: current.ir,
      entries: current.entries,
    });

    for (
      let attempt = 0;
      attempt < maximumCompetitionCreateAttempts;
      attempt += 1
    ) {
      try {
        const persisted = await this.persistRuntime({
          current,
          expectedRevision: input.expectedRevision,
          readyNodeKeys: resolved.readyNodeKeys,
          runtime: resolved.runtime,
          target,
          viewCode,
        });
        if (persisted) return persisted;
      } catch (error) {
        if (error instanceof CompetitionRoomAccessCodeConflictError) continue;
        throw error;
      }
      const refreshed = await this.store.find(target.competitionId);
      if (refreshed) {
        const refreshedDocument = parseCompetitionDocument(refreshed.data);
        if (
          refreshedDocument.status === "compiled" &&
          refreshedDocument.runtime
        ) {
          return projectCompetitionMutationRecord(refreshed);
        }
      }
      throw new CompetitionRevisionConflictError();
    }
    throw new Error("대회 경기방을 만들지 못했습니다. 다시 시도해 주세요.");
  }

  async advanceCompetition(input: {
    competitionCode: string;
    expectedRevision: number;
    nodeKey: string;
    roomRevision?: number;
  }): Promise<CompetitionMutationRecord> {
    const target = await this.requireCompetitionWriteTarget(
      input.competitionCode,
    );
    const currentRecord = await this.currentRecord(target.competitionId);
    const current = parseCompetitionDocument(currentRecord.data);
    if (current.status !== "compiled" || !current.runtime) {
      throw new Error("실행 중인 대회를 찾을 수 없습니다.");
    }
    const currentNode = runtimeNode(current.runtime, input.nodeKey);
    if (currentNode.processedRoomRevision !== null) {
      if (
        input.roomRevision === undefined ||
        input.roomRevision <= currentNode.processedRoomRevision
      ) {
        return projectCompetitionMutationRecord(currentRecord);
      }
      throw new CompetitionAdvancementConflictError();
    }
    if (!currentNode.room || !this.roomStore) {
      throw new Error("대회 경기방 저장소가 없습니다.");
    }
    const roomRecord = await this.roomStore.find(currentNode.room.roomId);
    if (
      !roomRecord ||
      !isCompetitionOwnedRoom(roomRecord, target.competitionId)
    ) {
      throw new Error("대회 경기방 소유권이 올바르지 않습니다.");
    }
    if (
      input.roomRevision !== undefined &&
      input.roomRevision !== roomRecord.revision
    ) {
      throw new CompetitionRevisionConflictError();
    }
    const result = deriveCompetitionRoomResult(
      decodeStoredRoomDocument({
        data: roomRecord.data,
        metadata: roomRecord.metadata,
      }).document,
    );
    const advanced = applyCompetitionRoomResult({
      runtime: current.runtime,
      ir: current.ir,
      entries: current.entries,
      nodeKey: input.nodeKey,
      roomRevision: roomRecord.revision,
      result,
    });
    if (!advanced.changed)
      return projectCompetitionMutationRecord(currentRecord);

    const viewCode = await this.competitionViewCode(target.competitionId);
    try {
      const persisted = await this.persistRuntime({
        current,
        expectedRevision: input.expectedRevision,
        readyNodeKeys: advanced.readyNodeKeys,
        runtime: advanced.runtime,
        target,
        viewCode,
      });
      if (persisted) return persisted;
    } catch (error) {
      if (!(error instanceof CompetitionRoomAccessCodeConflictError)) {
        throw error;
      }
    }
    const refreshed = await this.store.find(target.competitionId);
    if (refreshed) {
      const refreshedDocument = parseCompetitionDocument(refreshed.data);
      const refreshedNode =
        refreshedDocument.status === "compiled" && refreshedDocument.runtime
          ? runtimeNode(refreshedDocument.runtime, input.nodeKey)
          : null;
      if (
        refreshedNode &&
        refreshedNode.processedRoomRevision !== null &&
        refreshedNode.processedRoomRevision >= roomRecord.revision
      ) {
        return projectCompetitionMutationRecord(refreshed);
      }
    }
    throw new CompetitionRevisionConflictError();
  }

  async updateCompetitionName(input: {
    competitionCode: string;
    expectedRevision: number;
    name: string;
  }): Promise<CompetitionMutationRecord> {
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
          record: projectCompetitionMutationRecord(record),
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

  private async currentRecord(competitionId: string) {
    const record = await this.store.find(competitionId);
    if (!record) throw new Error("대회를 찾을 수 없습니다.");
    return record;
  }

  private async competitionViewCode(competitionId: string) {
    const codes = await this.store.findAccessCodes(competitionId);
    const viewCode = codes.find((code) => code.mode === "view")?.code;
    if (!viewCode) throw new Error("대회 읽기 링크가 없습니다.");
    return viewCode;
  }

  private async persistRuntime(input: {
    current: Extract<CompetitionDocument, { status: "compiled" }>;
    expectedRevision: number;
    readyNodeKeys: string[];
    runtime: CompetitionRuntime;
    target: { competitionCode: string; competitionId: string };
    viewCode: string;
  }): Promise<CompetitionMutationRecord | null> {
    let runtime = input.runtime;
    const rooms: NewCompetitionRoomRecord[] = [];
    const entriesById = new Map(
      input.current.entries.map((entry) => [entry.id, entry]),
    );
    const ownership = roomOwnershipSchema.parse({
      ownershipMode: "competition_owned",
      ownerCompetitionId: input.target.competitionId,
      ownerCompetitionViewCode: input.viewCode,
      ownerCompetitionNameSnapshot: input.current.competition.name,
    });

    for (const nodeKey of input.readyNodeKeys) {
      const node = runtimeNode(runtime, nodeKey);
      const members = node.participantIds.map((entryId) => {
        const entry = entriesById.get(entryId);
        if (!entry) throw new Error("대회 참가 엔트리를 찾을 수 없습니다.");
        return structuredClone(entry);
      });
      if (node.kind === "single_elimination" && members.length < 2) {
        throw new Error(
          "single-elimination 경기방은 참가자 2명 이상이 필요합니다.",
        );
      }
      const record = this.createCompetitionRoomRecord({
        members,
        name: node.nodeKey,
        nodeKey: node.nodeKey,
        ownership,
        scheduleKind: node.kind,
      });
      rooms.push(record);
      const viewCode = record.accessCodes.find(
        (code) => code.mode === "view",
      )?.code;
      if (!viewCode)
        throw new Error("대회 경기방 읽기 링크를 만들지 못했습니다.");
      runtime = markCompetitionRoomCreated(runtime, {
        nodeKey,
        roomId: record.roomId,
        viewCode,
      });
    }

    const next = createCompetitionCompiledDocument({
      name: input.current.competition.name,
      ownership: input.current.competition.ownership,
      dsl: input.current.dsl,
      canonicalJson: input.current.canonicalJson,
      ir: input.current.ir,
      hash: input.current.hash,
      entries: input.current.entries,
      runtime,
    });
    const change = {
      kind: "competition.runtime-advanced" as const,
      status: runtime.status,
      nodeKeys: input.readyNodeKeys,
    };
    if (rooms.length > 0) {
      const result = await this.store.createRuntimeRooms({
        competitionCode: input.target.competitionCode,
        competitionId: input.target.competitionId,
        data: next,
        expectedRevision: input.expectedRevision,
        rooms,
      });
      return result
        ? projectCompetitionMutationRecord(result.competition)
        : null;
    }
    return this.replace(input.target, input.expectedRevision, next, change);
  }

  private createCompetitionRoomRecord(input: CompetitionRoomRecordInput) {
    return (
      this.dependencies.createCompetitionRoomRecord?.(input) ??
      createCompetitionRoomRecord(input)
    );
  }

  private async replace(
    target: { competitionCode: string; competitionId: string },
    expectedRevision: number,
    document: CompetitionDocument,
    change: Parameters<CompetitionDocumentStore["replace"]>[4],
  ): Promise<CompetitionMutationRecord> {
    const record = await this.store.replace(
      target.competitionId,
      target.competitionCode,
      expectedRevision,
      document,
      change,
    );
    if (!record) throw new CompetitionRevisionConflictError();
    return projectCompetitionMutationRecord(record);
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

function projectCompetitionMutationRecord(
  record: CompetitionRecord,
): CompetitionMutationRecord {
  const ownership = parseCompetitionDocument(record.data).competition.ownership;
  switch (ownership.ownershipMode) {
    case "standalone":
      return record;
    case "event_owned":
      return { ...record, ownerEventId: ownership.ownerEventId };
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

function validateCompetitionEntries(entries: CompetitionEntry[]) {
  const parsed = competitionEntrySchema.array().max(512).parse(entries);
  const ids = new Set<string>();
  for (const entry of parsed) {
    if (ids.has(entry.id)) {
      throw new Error("대회 참가 엔트리 ID가 중복되었습니다.");
    }
    ids.add(entry.id);
  }
  return parsed;
}

function isCompetitionOwnedRoom(
  record: Awaited<ReturnType<RoomDocumentStore["find"]>> & object,
  competitionId: string,
) {
  if (
    (record.metadata.schemaVersion !== 4 &&
      record.metadata.schemaVersion !== 5) ||
    record.metadata.ownershipMode !== "competition_owned" ||
    record.metadata.ownerCompetitionId !== competitionId
  ) {
    return false;
  }
  const document = decodeStoredRoomDocument({
    data: record.data,
    metadata: record.metadata,
  }).document;
  const ownership = roomOwnership(document);
  return (
    ownership.ownershipMode === "competition_owned" &&
    ownership.ownerCompetitionId === competitionId
  );
}
