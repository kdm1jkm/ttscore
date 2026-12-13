import {
  applyCompetitionRoomResult,
  CompetitionAdvancementConflictError,
  CompetitionAdvancementNotReadyError,
  deriveCompetitionRoomResult,
  markCompetitionRoomCreated,
  resolveReadyCompetitionNodes,
} from "@ttscore/domain/competition/advancement";
import { compileCompetitionDsl as compileDsl } from "@ttscore/domain/competition/dsl/compiler";
import { parseCompetitionDslDraft } from "@ttscore/domain/competition/dsl/parser";
import { createCompetitionDslTemplate } from "@ttscore/domain/competition/dsl/templates";
import type { CompetitionDslIssue } from "@ttscore/domain/competition/dsl/types";
import { createCompetitionRoomDocument } from "@ttscore/domain/competition/room-document";
import {
  type CompetitionRuntime,
  createCompetitionRuntimeTree,
} from "@ttscore/domain/competition/tree";
import {
  type CompetitionDocumentCompiled,
  type CompetitionEntry,
  competitionEntrySchema,
  createCompetitionCompiledDocument,
  createCompetitionDraftDocument,
} from "@ttscore/domain/competition/types";
import {
  resourceNameInput,
  roomOwnershipSchema,
} from "@ttscore/domain/resource/ownership";
import { defaultSkillLevel } from "@ttscore/domain/room/handicap";
import type {
  CompetitionPageModel,
  competitionMutationResponseSchema,
  createCompetitionResponseSchema,
} from "@ttscore/protocol/http/competitions";
import type { ResourceMutation } from "@ttscore/protocol/primitives";
import type { z } from "zod";
import { type Db, retryOnUniqueViolation, type Tx } from "../db/client.ts";
import {
  ApiFailure,
  notFound,
  readOnly,
  staleRevision,
  validation,
} from "../errors.ts";
import { createAccessCode, createUuidV7String } from "../ids.ts";
import type { Notifier } from "../notify.ts";
import { findRoomPhases, insertRoom, loadRoom } from "../rooms/repository.ts";
import { hashCompetitionDsl } from "./dsl-hash.ts";
import {
  type CompetitionRow,
  findCompetitionAccess,
  findCompetitionCodes,
  insertCompetition,
  type LoadedCompetition,
  listNodeRooms,
  loadCompetition,
  replaceEntries,
  updateCompetitionRow,
  writeRuntime,
} from "./repository.ts";

export type CompetitionMutationResponse = z.infer<
  typeof competitionMutationResponseSchema
>;
export type CreateCompetitionResponse = z.infer<
  typeof createCompetitionResponseSchema
>;

/** 대회 대상: 공개 API는 접근 코드, room 자동 진행은 내부 ID를 쓴다. */
export type CompetitionTarget = { code: string } | { competitionId: string };

export type AdvanceResult = CompetitionMutationResponse & {
  changed: boolean;
  competitionId: string;
  ownerEventId: string | null;
};

const maximumCreateAttempts = 8;
const maximumEntries = 512;
const startedMessage = "대회가 시작된 뒤에는 변경할 수 없습니다.";

export type CompetitionServiceDeps = {
  db: Db;
  notifier: Notifier;
  now: () => number;
};

export function createCompetitionService(deps: CompetitionServiceDeps) {
  const { db, notifier, now } = deps;

  function publish(
    result: {
      revision: number;
      competitionId: string;
      ownerEventId: string | null;
    },
    mutation: ResourceMutation,
  ) {
    notifier.publish({
      resource: { kind: "competition", id: result.competitionId },
      revision: result.revision,
      mutation,
      ...(result.ownerEventId
        ? { alsoTo: [{ kind: "event" as const, id: result.ownerEventId }] }
        : {}),
    });
  }

  function resolveEditTarget(tx: Tx, target: CompetitionTarget) {
    if ("competitionId" in target) return target.competitionId;
    const access = findCompetitionAccess(tx, target.code);
    if (!access) throw notFound("대회를 찾을 수 없습니다.");
    if (access.mode !== "edit") throw readOnly("보기 전용 대회 링크입니다.");
    return access.competitionId;
  }

  function requireLoaded(tx: Tx, competitionId: string) {
    const loaded = loadCompetition(tx, competitionId);
    if (!loaded) throw notFound("대회를 찾을 수 없습니다.");
    return loaded;
  }

  function assertRevision(row: CompetitionRow, expectedRevision: number) {
    if (row.revision !== expectedRevision) throw staleRevision();
  }

  function assertNotStarted(row: CompetitionRow) {
    if (row.status === "running" || row.status === "completed") {
      throw new ApiFailure("conflict", startedMessage);
    }
  }

  /** 접근 코드로 대상 대회를 잠근 뒤 CAS 변경 하나를 실행하고 커밋 후 알린다. */
  function mutate(
    code: string,
    expectedRevision: number,
    mutation: ResourceMutation,
    apply: (
      tx: Tx,
      loaded: LoadedCompetition,
      revision: number,
    ) => CompetitionRow["status"],
  ): CompetitionMutationResponse {
    const result = db.transaction(
      (tx) => {
        const competitionId = resolveEditTarget(tx, { code });
        const loaded = requireLoaded(tx, competitionId);
        assertRevision(loaded.row, expectedRevision);
        const revision = loaded.row.revision + 1;
        const status = apply(tx, loaded, revision);
        return {
          revision,
          status,
          competitionId,
          ownerEventId: loaded.row.ownerEventId,
        };
      },
      { behavior: "immediate" },
    );
    publish(result, mutation);
    return { revision: result.revision, status: result.status };
  }

  /** 준비된 node마다 setup 경기방을 만들고 실행 트리를 저장한다(트랜잭션 안). */
  function persistRuntime(
    tx: Tx,
    loaded: LoadedCompetition & { document: CompetitionDocumentCompiled },
    runtimeInput: CompetitionRuntime,
    readyNodeKeys: readonly string[],
    revision: number,
  ) {
    const competitionId = loaded.row.id;
    const viewCode = findCompetitionCodes(tx, competitionId).view;
    const ownership = roomOwnershipSchema.parse({
      ownershipMode: "competition_owned",
      ownerCompetitionId: competitionId,
      ownerCompetitionViewCode: viewCode,
      ownerCompetitionNameSnapshot: loaded.row.name,
    });
    const entriesById = new Map(
      loaded.document.entries.map((entry) => [entry.id, entry]),
    );
    const timestamp = now();
    let runtime = runtimeInput;
    for (const nodeKey of readyNodeKeys) {
      const node = runtime.nodes.find(
        (candidate) => candidate.nodeKey === nodeKey,
      );
      if (!node) throw new Error("대회 실행 node를 찾을 수 없습니다.");
      const members = node.participantIds.map((entryId) => {
        const entry = entriesById.get(entryId);
        if (!entry) throw new Error("대회 참가 엔트리를 찾을 수 없습니다.");
        return structuredClone(entry);
      });
      if (node.kind === "single_elimination" && members.length < 2) {
        throw new ApiFailure(
          "competition_not_ready",
          "토너먼트는 참가자 2명 이상이 필요합니다.",
        );
      }
      const roomId = createUuidV7String();
      const roomEditCode = createAccessCode();
      const roomViewCode = createAccessCode();
      insertRoom(tx, {
        roomId,
        document: createCompetitionRoomDocument({
          name: node.nodeKey,
          members,
          scheduleKind: node.kind,
          ownership,
        }),
        editCode: roomEditCode,
        viewCode: roomViewCode,
        ownerNodeKey: nodeKey,
        now: timestamp,
      });
      runtime = markCompetitionRoomCreated(runtime, {
        nodeKey,
        roomId,
        viewCode: roomViewCode,
      });
    }
    writeRuntime(tx, competitionId, loaded.document.runtime, runtime);
    updateCompetitionRow(tx, competitionId, {
      status: runtime.status,
      revision,
      updatedAt: timestamp,
    });
    return runtime.status;
  }

  function requireCompiled(loaded: LoadedCompetition) {
    if (loaded.document.status !== "compiled") {
      throw new ApiFailure(
        "competition_not_ready",
        "실행 가능한 DSL을 먼저 적용해야 합니다.",
      );
    }
    return loaded as LoadedCompetition & {
      document: CompetitionDocumentCompiled;
    };
  }

  /**
   * 완료된 경기방 결과를 대회 실행 트리에 반영하고 다음 준비된 경기방을 만든다.
   * 공개 API(코드 + expectedRevision)와 room 자동 진행(competitionId)이 함께 쓴다. 알림은 호출자가 보낸다.
   */
  function advanceCompetition(
    target: CompetitionTarget,
    nodeKey: string,
    expectedRevision?: number,
    roomRevision?: number,
  ): AdvanceResult {
    return retryOnUniqueViolation(maximumCreateAttempts, () =>
      db.transaction(
        (tx) => {
          const competitionId = resolveEditTarget(tx, target);
          const loaded = requireLoaded(tx, competitionId);
          const unchanged = {
            changed: false,
            revision: loaded.row.revision,
            status: loaded.row.status,
            competitionId,
            ownerEventId: loaded.row.ownerEventId,
          };
          const compiled = requireCompiled(loaded);
          const runtime = compiled.document.runtime;
          if (!runtime) {
            throw new ApiFailure(
              "competition_not_ready",
              "실행 중인 대회를 찾을 수 없습니다.",
            );
          }
          if (expectedRevision !== undefined) {
            assertRevision(loaded.row, expectedRevision);
          }
          const node = runtime.nodes.find(
            (candidate) => candidate.nodeKey === nodeKey,
          );
          if (!node) throw notFound("대회 대진 node를 찾을 수 없습니다.");
          if (node.processedRoomRevision !== null) {
            if (
              roomRevision === undefined ||
              roomRevision <= node.processedRoomRevision
            ) {
              return unchanged;
            }
            throw new ApiFailure("competition_advance_conflict");
          }
          if (!node.room) {
            throw new ApiFailure(
              "competition_not_ready",
              "결과를 취합할 대회 대진이 없습니다.",
            );
          }
          const room = loadRoom(tx, node.room.roomId);
          const ownership = room?.document.ownership;
          if (
            !room ||
            ownership?.ownershipMode !== "competition_owned" ||
            ownership.ownerCompetitionId !== competitionId
          ) {
            throw new ApiFailure(
              "conflict",
              "대회 대진 소유권이 올바르지 않습니다.",
            );
          }
          if (
            roomRevision !== undefined &&
            roomRevision !== room.row.revision
          ) {
            throw staleRevision();
          }
          const advanced = domainCall(() =>
            applyCompetitionRoomResult({
              runtime,
              ir: compiled.document.ir,
              entries: compiled.document.entries,
              nodeKey,
              roomRevision: room.row.revision,
              result: deriveCompetitionRoomResult(room.document),
            }),
          );
          if (!advanced.changed) return unchanged;
          const revision = loaded.row.revision + 1;
          const status = domainCall(() =>
            persistRuntime(
              tx,
              compiled,
              advanced.runtime,
              advanced.readyNodeKeys,
              revision,
            ),
          );
          return {
            changed: true,
            revision,
            status,
            competitionId,
            ownerEventId: loaded.row.ownerEventId,
          };
        },
        { behavior: "immediate" },
      ),
    );
  }

  return {
    createStandaloneCompetition(name: string): CreateCompetitionResponse {
      const validName = requireName(name);
      return retryOnUniqueViolation(maximumCreateAttempts, () => {
        const competitionId = createUuidV7String();
        const editCode = createAccessCode();
        const viewCode = createAccessCode();
        db.transaction(
          (tx) =>
            insertCompetition(tx, {
              competitionId,
              name: validName,
              dslJson: JSON.stringify(
                createCompetitionDslTemplate("round_robin_only"),
              ),
              editCode,
              viewCode,
              now: now(),
            }),
          { behavior: "immediate" },
        );
        return { editCode, viewCode, competitionId };
      });
    },

    getCompetitionPageModel(code: string): CompetitionPageModel {
      const access = findCompetitionAccess(db, code);
      if (!access) throw notFound("대회를 찾을 수 없습니다.");
      const loaded = loadCompetition(db, access.competitionId);
      if (!loaded) throw notFound("대회를 찾을 수 없습니다.");
      const { row, document } = loaded;
      const codes = findCompetitionCodes(db, row.id);
      const runtime =
        document.status === "compiled" ? document.runtime : undefined;
      const ownership = document.competition.ownership;
      const roomCodes = new Map<string, { edit?: string; view?: string }>();
      for (const entry of runtime ? listNodeRooms(db, row.id) : []) {
        const codesForNode = roomCodes.get(entry.nodeKey) ?? {};
        codesForNode[entry.mode] = entry.code;
        roomCodes.set(entry.nodeKey, codesForNode);
      }
      const phases = findRoomPhases(
        db,
        (runtime?.nodes ?? []).flatMap((node) =>
          node.room ? [node.room.roomId] : [],
        ),
      );
      return {
        access: access.mode,
        code,
        realtimeKey: row.id,
        viewCode: codes.view,
        revision: row.revision,
        name: row.name,
        status: row.status,
        dslText: JSON.stringify(document.dsl, null, 2),
        entriesText: document.entries
          .map((entry) => entry.displayName)
          .join("\n"),
        parentEvent:
          ownership.ownershipMode === "event_owned"
            ? {
                name: ownership.ownerEventNameSnapshot,
                viewCode: ownership.ownerEventViewCode,
              }
            : null,
        nodes: (runtime?.nodes ?? []).map((node) => ({
          nodeKey: node.nodeKey,
          parentKey: node.parentKey,
          depth: node.depth,
          kind: node.kind,
          slots: node.slots,
          status: node.status,
          roomCode: roomCodes.get(node.nodeKey)?.view ?? null,
          ...(access.mode === "edit"
            ? { roomEditCode: roomCodes.get(node.nodeKey)?.edit ?? null }
            : {}),
          roomPhase: node.room ? (phases.get(node.room.roomId) ?? null) : null,
        })),
      };
    },

    renameCompetition(code: string, expectedRevision: number, name: string) {
      const validName = requireName(name);
      return mutate(
        code,
        expectedRevision,
        "competition.name-updated",
        (tx, loaded, revision) => {
          updateCompetitionRow(tx, loaded.row.id, {
            name: validName,
            revision,
            updatedAt: now(),
          });
          return loaded.row.status;
        },
      );
    },

    saveCompetitionDsl(
      code: string,
      expectedRevision: number,
      dslText: string,
    ) {
      return mutate(
        code,
        expectedRevision,
        "competition.dsl-saved",
        (tx, loaded, revision) => {
          assertNotStarted(loaded.row);
          const draft = parseCompetitionDslDraft(dslText);
          if (!draft.success) throw dslInvalid(draft.issues);
          const next = createCompetitionDraftDocument({
            name: loaded.document.competition.name,
            ownership: loaded.document.competition.ownership,
            dsl: draft.data,
            entries: loaded.document.entries,
          });
          updateCompetitionRow(tx, loaded.row.id, {
            status: "draft",
            dslJson: JSON.stringify(next.dsl),
            canonicalJson: null,
            irJson: null,
            dslHash: null,
            revision,
            updatedAt: now(),
          });
          return "draft";
        },
      );
    },

    compileCompetitionDsl(
      code: string,
      expectedRevision: number,
      dslText: string,
    ) {
      return mutate(
        code,
        expectedRevision,
        "competition.dsl-applied",
        (tx, loaded, revision) => {
          assertNotStarted(loaded.row);
          const compiled = compileDsl(dslText);
          if (!compiled.success) throw dslInvalid(compiled.issues);
          const next = createCompetitionCompiledDocument({
            name: loaded.document.competition.name,
            ownership: loaded.document.competition.ownership,
            dsl: compiled.data.dsl,
            canonicalJson: compiled.data.canonicalJson,
            ir: compiled.data.ir,
            hash: hashCompetitionDsl(compiled.data.canonicalJson),
            entries: loaded.document.entries,
          });
          updateCompetitionRow(tx, loaded.row.id, {
            status: "compiled",
            dslJson: JSON.stringify(next.dsl),
            canonicalJson: next.canonicalJson,
            irJson: JSON.stringify(next.ir),
            dslHash: next.hash,
            revision,
            updatedAt: now(),
          });
          return "compiled";
        },
      );
    },

    saveCompetitionEntries(
      code: string,
      expectedRevision: number,
      entriesText: string,
    ) {
      const entries = parseEntriesText(entriesText);
      return mutate(
        code,
        expectedRevision,
        "competition.entries-saved",
        (tx, loaded, revision) => {
          assertNotStarted(loaded.row);
          replaceEntries(tx, loaded.row.id, entries);
          updateCompetitionRow(tx, loaded.row.id, {
            revision,
            updatedAt: now(),
          });
          return loaded.row.status;
        },
      );
    },

    startCompetition(
      code: string,
      expectedRevision: number,
    ): CompetitionMutationResponse {
      const result = retryOnUniqueViolation(maximumCreateAttempts, () =>
        db.transaction(
          (tx) => {
            const competitionId = resolveEditTarget(tx, { code });
            const loaded = requireLoaded(tx, competitionId);
            const ownerEventId = loaded.row.ownerEventId;
            if (
              loaded.row.status === "running" ||
              loaded.row.status === "completed"
            ) {
              return {
                changed: false,
                revision: loaded.row.revision,
                status: loaded.row.status,
                competitionId,
                ownerEventId,
              };
            }
            const compiled = requireCompiled(loaded);
            assertRevision(loaded.row, expectedRevision);
            const resolved = domainCall(() =>
              resolveReadyCompetitionNodes({
                runtime: createCompetitionRuntimeTree({
                  dslHash: compiled.document.hash,
                  ir: compiled.document.ir,
                }),
                ir: compiled.document.ir,
                entries: compiled.document.entries,
              }),
            );
            const revision = loaded.row.revision + 1;
            const status = domainCall(() =>
              persistRuntime(
                tx,
                compiled,
                resolved.runtime,
                resolved.readyNodeKeys,
                revision,
              ),
            );
            return {
              changed: true,
              revision,
              status,
              competitionId,
              ownerEventId,
            };
          },
          { behavior: "immediate" },
        ),
      );
      if (result.changed) publish(result, "competition.started");
      return {
        revision: result.revision,
        status: result.status,
        started: true,
      };
    },

    advanceCompetition,

    /** 공개 advance 엔드포인트: 변경이 있으면 커밋 후 알린다. */
    advanceCompetitionByCode(
      code: string,
      nodeKey: string,
      expectedRevision: number,
      roomRevision?: number,
    ): CompetitionMutationResponse {
      const result = advanceCompetition(
        { code },
        nodeKey,
        expectedRevision,
        roomRevision,
      );
      if (result.changed) publish(result, "competition.room-advanced");
      return { revision: result.revision, status: result.status };
    },
  };
}

export type CompetitionService = ReturnType<typeof createCompetitionService>;

function requireName(value: string) {
  const result = resourceNameInput(value);
  if (!result.ok) throw validation(result.message);
  return result.name;
}

function dslInvalid(issues: CompetitionDslIssue[]) {
  return new ApiFailure(
    "dsl_invalid",
    "대회 DSL이 실행 가능한 구조가 아닙니다.",
    { issues },
  );
}

/** 줄마다 참가자 이름 하나(2-40자, 최대 512명). 엔트리마다 새 UUIDv7과 실력 10을 준다. */
export function parseEntriesText(text: string): CompetitionEntry[] {
  const names = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (
    names.length > maximumEntries ||
    names.some((name) => name.length < 2 || name.length > 40)
  ) {
    throw validation("참가자 이름을 줄마다 2-40자로 입력해 주세요.");
  }
  const entries = names.map((displayName) => ({
    id: createUuidV7String(),
    displayName,
    skillLevel: defaultSkillLevel,
  }));
  const parsed = competitionEntrySchema
    .array()
    .max(maximumEntries)
    .safeParse(entries);
  if (!parsed.success) {
    throw validation("참가자 이름을 줄마다 2-40자로 입력해 주세요.");
  }
  return parsed.data;
}

/** 도메인 대회 오류를 API 오류로 바꾼다. */
function domainCall<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof ApiFailure) throw error;
    if (error instanceof CompetitionAdvancementNotReadyError) {
      throw new ApiFailure("competition_not_ready", error.message);
    }
    if (error instanceof CompetitionAdvancementConflictError) {
      throw new ApiFailure("competition_advance_conflict", error.message);
    }
    // 도메인은 일반 Error나 ZodError로 입력 오류를 알린다. SQLite·프로그래밍 오류는 그대로 둔다.
    if (
      error instanceof Error &&
      (error.constructor === Error || error.name === "ZodError")
    ) {
      throw new ApiFailure("validation", error.message);
    }
    throw error;
  }
}
