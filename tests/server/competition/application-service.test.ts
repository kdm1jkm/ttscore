import assert from "node:assert/strict";
import test from "node:test";
import { createCompetitionDslTemplate } from "../../../src/domain/competition/dsl/templates.ts";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
} from "../../../src/domain/room/document-codec.ts";
import {
  CompetitionApplicationService,
  CompetitionDslValidationError,
} from "../../../src/server/competition/application-service.ts";
import type { CompetitionDocumentStore } from "../../../src/server/competition/document-store.ts";
import { EventApplicationService } from "../../../src/server/event/application-service.ts";
import { createCompetitionRoomRecord } from "../../../src/server/room/competition-room-record.ts";
import type {
  RoomDocumentStore,
  RoomRecord,
} from "../../../src/server/room/document-store.ts";
import {
  llmPasteCompetitionDslJson,
  llmPasteCompetitionEntries,
} from "../../fixtures/competition-llm-paste-flow.ts";
import {
  MemoryCompetitionStore,
  MemoryEventStore,
} from "../../support/aggregate-stores.ts";

const competitionId = "0190f000-0000-7000-8000-000000000010";
const eventId = "0190f000-0000-7000-8000-000000000001";

test("standalone Competition 생성과 LLM paste DSL draft/compile은 서버에서 다시 검증한다", async () => {
  const store = new MemoryCompetitionStore();
  const service = new CompetitionApplicationService(store, undefined, {
    createCompetitionId: () => competitionId,
    createCompetitionAccessCode: codeSequence("C"),
  });
  const created = await service.createCompetition({ name: "상위부" });
  const loaded = await service.findCompetition(created.editCode);
  assert.equal(loaded?.document.status, "draft");

  const savedDraft = await service.saveDslDraft({
    competitionCode: created.editCode,
    expectedRevision: 1,
    dslText: llmPasteCompetitionDslJson,
  });
  assert.equal("ownerEventId" in savedDraft, false);
  const saved = await service.findCompetition(created.editCode);
  assert.equal(saved?.record.revision, 2);
  assert.equal(saved?.document.dsl.root.key, "finals");

  await service.compileDsl({
    competitionCode: created.editCode,
    expectedRevision: 2,
    dslText: llmPasteCompetitionDslJson,
  });
  const compiled = await service.findCompetition(created.editCode);
  assert.equal(compiled?.document.status, "compiled");
  if (compiled?.document.status !== "compiled") assert.fail("not compiled");
  assert.deepEqual(
    compiled.document.ir.nodes.map((node) => node.key),
    ["group-a", "group-b", "finals"],
  );
  await assert.rejects(
    service.compileDsl({
      competitionCode: created.editCode,
      expectedRevision: 3,
      dslText: JSON.stringify({ invalid: true }),
    }),
    CompetitionDslValidationError,
  );
});

test("LLM paste DSL은 참가자 저장 이후 실행되어 준비된 leaf Room을 만든다", async () => {
  const roomStore = new MemoryRoomStore();
  const store = new RuntimeCompetitionStore(roomStore);
  let roomIdIndex = 120;
  let accessCodeIndex = 0;
  const service = new CompetitionApplicationService(store, undefined, {
    createCompetitionId: () => competitionId,
    createCompetitionAccessCode: codeSequence("P"),
    roomStore,
    createCompetitionRoomRecord: (input) =>
      createCompetitionRoomRecord(input, {
        createRoomId: () => uuid(roomIdIndex++),
        createRoomAccessCode: () =>
          `P${String(accessCodeIndex++).padStart(21, "0")}`,
      }),
  });
  const created = await service.createCompetition({ name: "외부 LLM 대회" });
  await service.setCompetitionEntries({
    competitionCode: created.editCode,
    expectedRevision: 1,
    entries: llmPasteCompetitionEntries,
  });
  await service.saveDslDraft({
    competitionCode: created.editCode,
    expectedRevision: 2,
    dslText: llmPasteCompetitionDslJson,
  });
  await service.compileDsl({
    competitionCode: created.editCode,
    expectedRevision: 3,
    dslText: llmPasteCompetitionDslJson,
  });

  const started = await service.startCompetition({
    competitionCode: created.editCode,
    expectedRevision: 4,
  });
  const startedDocument = parseRuntime(started.data);
  const roomCreatedNodes = startedDocument.runtime.nodes.filter(
    (node) => node.status === "room_created",
  );
  const finals = startedDocument.runtime.nodes.find(
    (node) => node.nodeKey === "finals",
  );

  assert.equal(started.revision, 5);
  assert.equal(store.rooms.size, 2);
  assert.deepEqual(
    roomCreatedNodes.map((node) => node.nodeKey),
    ["group-a", "group-b"],
  );
  assert.deepEqual(roomCreatedNodes[0]?.participantIds, [
    llmPasteCompetitionEntries[0]?.id,
    llmPasteCompetitionEntries[1]?.id,
  ]);
  assert.deepEqual(roomCreatedNodes[1]?.participantIds, [
    llmPasteCompetitionEntries[2]?.id,
    llmPasteCompetitionEntries[3]?.id,
  ]);
  assert.equal(finals?.status, "pending");
});

test("Event-owned Competition은 event 편집 code로만 새로 만들 수 있다", async () => {
  const eventStore = new MemoryEventStore();
  const eventService = new EventApplicationService(eventStore, {
    createEventId: () => eventId,
    createEventAccessCode: codeSequence("E"),
  });
  const event = await eventService.createEvent({ name: "행사" });
  const store = new MemoryCompetitionStore();
  eventStore.connectCompetitionStore(store);
  const service = new CompetitionApplicationService(store, eventStore, {
    createCompetitionId: () => competitionId,
    createCompetitionAccessCode: codeSequence("O"),
  });
  const created = await service.createCompetition({
    name: "하위부",
    eventCode: event.editCode,
  });
  const savedDraft = await service.saveDslDraft({
    competitionCode: created.editCode,
    expectedRevision: 1,
    dslText: JSON.stringify(createCompetitionDslTemplate("round_robin_only")),
  });
  const loaded = await service.findCompetition(created.editCode);

  assert.equal(savedDraft.ownerEventId, eventId);
  assert.equal(
    loaded?.document.competition.ownership.ownershipMode,
    "event_owned",
  );
  assert.equal(loaded?.document.competition.ownership.ownerEventId, eventId);
  assert.equal(
    (await eventService.findEvent(event.editCode))?.document.competitions
      .length,
    1,
  );
  await assert.rejects(
    service.createCompetition({ name: "위조", eventCode: event.viewCode }),
    /편집 링크/,
  );
  assert.equal(await service.findCompetition(event.editCode), null);
});

test("대회 실행은 leaf Room을 원자 생성하고 child 결과로 parent를 한 번만 만든다", async () => {
  const roomStore = new MemoryRoomStore();
  const store = new RuntimeCompetitionStore(roomStore);
  let roomIdIndex = 20;
  let accessCodeIndex = 0;
  const service = new CompetitionApplicationService(store, undefined, {
    createCompetitionId: () => competitionId,
    createCompetitionAccessCode: codeSequence("T"),
    roomStore,
    createCompetitionRoomRecord: (input) =>
      createCompetitionRoomRecord(input, {
        createRoomId: () => uuid(roomIdIndex++),
        createRoomAccessCode: () =>
          `R${String(accessCodeIndex++).padStart(21, "0")}`,
      }),
  });
  const created = await service.createCompetition({ name: "본선" });
  const entries = [1, 2, 3, 4].map((index) => ({
    id: uuid(index),
    displayName: `선수${index}`,
    skillLevel: 5,
  }));
  await service.setCompetitionEntries({
    competitionCode: created.editCode,
    expectedRevision: 1,
    entries,
  });
  await service.compileDsl({
    competitionCode: created.editCode,
    expectedRevision: 2,
    dslText: JSON.stringify({
      dslVersion: 1,
      root: {
        key: "final",
        kind: "single_elimination",
        slots: 2,
        participants: [
          {
            source: { kind: "room_result", roomKey: "group-a" },
            selector: { kind: "rank", positions: [1] },
          },
          {
            source: { kind: "room_result", roomKey: "group-b" },
            selector: { kind: "rank", positions: [1] },
          },
        ],
        children: [
          {
            key: "group-a",
            kind: "round_robin",
            slots: 2,
            participants: [
              {
                source: { kind: "competition_entries" },
                selector: {
                  kind: "balanced_partition",
                  partitionIndex: 0,
                  partitionCount: 2,
                  partitionSize: 2,
                  emptyPolicy: "reject",
                },
              },
            ],
            children: [],
          },
          {
            key: "group-b",
            kind: "round_robin",
            slots: 2,
            participants: [
              {
                source: { kind: "competition_entries" },
                selector: {
                  kind: "balanced_partition",
                  partitionIndex: 1,
                  partitionCount: 2,
                  partitionSize: 2,
                  emptyPolicy: "reject",
                },
              },
            ],
            children: [],
          },
        ],
      },
    }),
  });

  const started = await service.startCompetition({
    competitionCode: created.editCode,
    expectedRevision: 3,
  });
  await assert.rejects(
    service.compileDsl({
      competitionCode: created.editCode,
      expectedRevision: started.revision,
      dslText: JSON.stringify(createCompetitionDslTemplate("round_robin_only")),
    }),
    /DSL을 변경할 수 없습니다/,
  );
  const startedDocument = parseRuntime(started.data);
  assert.equal(started.revision, 4);
  assert.equal(store.rooms.size, 2);
  assert.equal(
    startedDocument.runtime.nodes.filter(
      (node) => node.status === "room_created",
    ).length,
    2,
  );
  const groupA = startedDocument.runtime.nodes.find(
    (node) => node.nodeKey === "group-a",
  );
  const groupB = startedDocument.runtime.nodes.find(
    (node) => node.nodeKey === "group-b",
  );
  assert.ok(groupA?.room && groupB?.room);

  completeRoom(roomStore, groupA.room.roomId);
  const afterGroupA = await service.advanceCompetition({
    competitionCode: created.editCode,
    expectedRevision: 4,
    nodeKey: "group-a",
  });
  completeRoom(roomStore, groupB.room.roomId);
  const afterGroupB = await service.advanceCompetition({
    competitionCode: created.editCode,
    expectedRevision: afterGroupA.revision,
    nodeKey: "group-b",
  });
  const afterGroupBDocument = parseRuntime(afterGroupB.data);
  const final = afterGroupBDocument.runtime.nodes.find(
    (node) => node.nodeKey === "final",
  );
  assert.equal(afterGroupB.revision, 6);
  assert.equal(store.rooms.size, 3);
  assert.equal(final?.status, "room_created");
  assert.deepEqual(final?.participantIds, [uuid(1), uuid(3)]);

  const replay = await service.advanceCompetition({
    competitionCode: created.editCode,
    expectedRevision: 5,
    nodeKey: "group-b",
  });
  assert.equal(replay.revision, afterGroupB.revision);
  assert.equal(store.rooms.size, 3);

  assert.ok(final?.room);
  completeRoom(roomStore, final.room.roomId);
  const completed = await service.advanceCompetition({
    competitionCode: created.editCode,
    expectedRevision: afterGroupB.revision,
    nodeKey: "final",
  });
  assert.equal(parseRuntime(completed.data).runtime.status, "completed");
});

function parseRuntime(value: unknown) {
  const document = JSON.parse(JSON.stringify(value)) as {
    runtime: {
      status: string;
      nodes: Array<{
        nodeKey: string;
        status: string;
        room: { roomId: string } | null;
        participantIds: string[];
      }>;
    };
  };
  return document as typeof document & {
    runtime: NonNullable<typeof document.runtime>;
  };
}

function completeRoom(store: MemoryRoomStore, roomId: string) {
  const record = store.records.get(roomId);
  assert.ok(record);
  const decoded = decodeStoredRoomDocument({
    data: record.data,
    metadata: record.metadata,
  });
  const document = decoded.document;
  const first = document.members[0];
  const second = document.members[1];
  assert.ok(first && second);
  document.room.phase = "completed";
  const matchId = uuid(40 + store.records.size);
  document.matches = [
    {
      id: matchId,
      roundIndex: 1,
      sequenceIndex: 1,
      playerA: {
        memberId: first.id,
        displayName: first.displayName,
        skillLevel: first.skillLevel,
      },
      playerB: {
        memberId: second.id,
        displayName: second.displayName,
        skillLevel: second.skillLevel,
      },
      status: "completed",
      sets: [{ playerAScore: 11, playerBScore: 9 }],
    },
  ];
  if (
    "scheduleKind" in document &&
    document.scheduleKind === "single_elimination"
  ) {
    document.bracket = {
      slotCount: 2,
      participantIds: document.members.map((member) => member.id),
      matchIds: [{ key: "1:1", id: matchId }],
    };
  }
  const next = encodeStoredRoomDocument(document, decoded.source);
  store.records.set(roomId, {
    ...record,
    data: next.data,
    metadata: next.metadata,
    revision: record.revision + 1,
  });
}

class RuntimeCompetitionStore extends MemoryCompetitionStore {
  readonly rooms = new Map<string, RoomRecord>();
  private readonly roomStore: MemoryRoomStore;

  constructor(roomStore: MemoryRoomStore) {
    super();
    this.roomStore = roomStore;
  }

  async createRuntimeRooms(
    input: Parameters<CompetitionDocumentStore["createRuntimeRooms"]>[0],
  ) {
    const current = this.records.get(input.competitionId);
    if (!current || current.revision !== input.expectedRevision) return null;
    const next = {
      ...current,
      data: structuredClone(input.data),
      revision: current.revision + 1,
      updatedAt: new Date(),
    };
    this.records.set(input.competitionId, next);
    const rooms = input.rooms.map((room) => {
      const record: RoomRecord = {
        ...room,
        revision: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.rooms.set(record.roomId, record);
      this.roomStore.records.set(record.roomId, record);
      return record;
    });
    return { competition: next, rooms };
  }
}

class MemoryRoomStore implements RoomDocumentStore {
  readonly records = new Map<string, RoomRecord>();

  async find(roomId: string) {
    return this.records.get(roomId) ?? null;
  }

  async findAccessCode() {
    return null;
  }

  async findAccessCodes() {
    return [];
  }

  async insert() {
    throw new Error("사용하지 않는 Room insert");
  }

  async replace() {
    throw new Error("사용하지 않는 Room replace");
  }
}

function uuid(index: number) {
  return `0190f000-0000-7000-8000-${String(index).padStart(12, "0")}`;
}

function codeSequence(prefix: string) {
  let index = 0;
  return () => `${prefix}${String(index++).padStart(21, "0")}`;
}
