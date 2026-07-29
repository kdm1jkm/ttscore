import assert from "node:assert/strict";
import test from "node:test";
import { compileCompetitionDsl } from "../../../src/domain/competition/dsl/compiler.ts";
import { createCompetitionRuntimeTree } from "../../../src/domain/competition/tree.ts";
import {
  createCompetitionCompiledDocument,
  createCompetitionDraftDocument,
} from "../../../src/domain/competition/types.ts";
import { parseEventChange } from "../../../src/domain/event/events.ts";
import {
  appendEventCompetition,
  createEventDocument,
} from "../../../src/domain/event/types.ts";
import type { CompetitionRecord } from "../../../src/server/competition/document-store.ts";
import { hashCompetitionDsl } from "../../../src/server/competition/dsl-hash.ts";
import type { EventRecord } from "../../../src/server/event/document-store.ts";
import {
  EventSnapshotProjector,
  projectEventCompetitionSummary,
} from "../../../src/server/event/snapshot-projector.ts";
import type { CompetitionRoomSummaryRecord } from "../../../src/server/room/document-store.ts";

const eventId = "0190f000-0000-7000-8000-000000000001";
const firstCompetitionId = "0190f000-0000-7000-8000-000000000002";
const secondCompetitionId = "0190f000-0000-7000-8000-000000000003";
const unrelatedCompetitionId = "0190f000-0000-7000-8000-000000000004";
const eventViewCode = "V".repeat(22);
const firstViewCode = "A".repeat(22);
const secondViewCode = "B".repeat(22);
let roomIdIndex = 1;

test("행사 snapshot은 링크된 대회의 최소 요약만 batch 투영하고 다른 대회를 격리한다", async () => {
  const event = eventRecord(
    appendEventCompetition(
      appendEventCompetition(createEventDocument("여름 행사"), {
        competitionId: firstCompetitionId,
        competitionViewCode: firstViewCode,
        competitionNameSnapshot: "상위부",
      }),
      {
        competitionId: secondCompetitionId,
        competitionViewCode: secondViewCode,
        competitionNameSnapshot: "하위부",
      },
    ),
  );
  const first = draftRecord(firstCompetitionId, "상위부", 2);
  const second = runningMixedRecord();
  const unrelated = draftRecord(unrelatedCompetitionId, "외부 대회", 99);
  const requestedCompetitionIds: string[] = [];
  const roomRecords = new Map<string, CompetitionRoomSummaryRecord[]>([
    [
      secondCompetitionId,
      [
        room(secondCompetitionId, "setup"),
        room(secondCompetitionId, "league"),
        room(secondCompetitionId, "completed"),
        room(unrelatedCompetitionId, "completed"),
      ],
    ],
  ]);
  const projector = new EventSnapshotProjector({
    eventStore: {
      find: async () => event,
      findAccessCode: async (code) =>
        code === eventViewCode
          ? { code, eventId, mode: "view" as const }
          : null,
    },
    competitionStore: {
      find: async (competitionId) => {
        requestedCompetitionIds.push(competitionId);
        return (
          new Map([
            [firstCompetitionId, first],
            [secondCompetitionId, second],
            [unrelatedCompetitionId, unrelated],
          ]).get(competitionId) ?? null
        );
      },
      findAccessCodes: async (competitionId) =>
        competitionId === firstCompetitionId
          ? [
              { code: "E".repeat(22), mode: "edit" as const },
              { code: firstViewCode, mode: "view" as const },
            ]
          : [
              { code: "F".repeat(22), mode: "edit" as const },
              { code: secondViewCode, mode: "view" as const },
            ],
    },
    roomStore: {
      findByCompetitionId: async (competitionId) =>
        roomRecords.get(competitionId) ?? [],
    },
  });

  const snapshot = await projector.projectByCode(eventViewCode);

  assert.equal(snapshot?.revision, 7);
  assert.deepEqual(
    snapshot?.competitions.map((competition) => [
      competition.competitionId,
      competition.phase,
      competition.structureKind,
      competition.roomCounts,
      competition.attention,
    ]),
    [
      [
        firstCompetitionId,
        "draft",
        "round_robin",
        { total: 0, setup: 0, active: 0, completed: 0 },
        "needs_setup",
      ],
      [
        secondCompetitionId,
        "running",
        "mixed",
        { total: 3, setup: 1, active: 1, completed: 1 },
        "waiting_for_results",
      ],
    ],
  );
  assert.deepEqual(
    [...new Set(requestedCompetitionIds)].sort(),
    [firstCompetitionId, secondCompetitionId].sort(),
  );
  const serialized = JSON.stringify(snapshot);
  assert.equal(serialized.includes("외부 대회"), false);
  assert.equal(serialized.includes("Alpha"), false);
  assert.equal(serialized.includes("E".repeat(22)), false);
  assert.equal(serialized.includes("matches"), false);
  assert.equal(serialized.includes("entries"), false);
  assert.equal(serialized.includes("canonicalJson"), false);
});

test("행사 summary event는 대회 revision만 전달하고 행사 revision을 건드리지 않는다", () => {
  const summary = projectEventCompetitionSummary({
    eventId,
    link: {
      competitionId: secondCompetitionId,
      competitionViewCode: secondViewCode,
      competitionNameSnapshot: "하위부",
      order: 0,
    },
    record: runningMixedRecord(),
    accessCodes: [
      { code: "F".repeat(22), mode: "edit" },
      { code: secondViewCode, mode: "view" },
    ],
    rooms: [],
  });
  const change = parseEventChange({
    kind: "event.competition-summary-updated",
    competitionId: secondCompetitionId,
    competitionRevision: summary.competitionRevision,
    summary,
  });
  assert.equal(change.kind, "event.competition-summary-updated");
  assert.equal(change.summary.phase, "running");
  assert.equal(change.summary.roomCounts.total, 0);
});

function eventRecord(
  document: ReturnType<typeof createEventDocument>,
): EventRecord {
  return {
    eventId,
    data: document,
    revision: 7,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

function ownership() {
  return {
    ownershipMode: "event_owned" as const,
    ownerEventId: eventId,
    ownerEventViewCode: eventViewCode,
    ownerEventNameSnapshot: "여름 행사",
  };
}

function draftRecord(
  competitionId: string,
  name: string,
  revision: number,
): CompetitionRecord {
  return {
    competitionId,
    data: createCompetitionDraftDocument({
      name,
      ownership: ownership(),
      dsl: {
        dslVersion: 1,
        root: {
          key: "groups",
          kind: "round_robin",
          slots: null,
          participants: [
            {
              source: { kind: "competition_entries" },
              selector: { kind: "all" },
            },
          ],
          children: [],
        },
      },
      entries: [
        {
          id: "0190f000-0000-7000-8000-000000000010",
          displayName: "Alpha",
          skillLevel: 5,
        },
      ],
    }),
    revision,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

function runningMixedRecord(): CompetitionRecord {
  const dsl = {
    dslVersion: 1,
    root: {
      key: "final",
      kind: "single_elimination",
      slots: 2,
      participants: [
        {
          source: { kind: "room_result", roomKey: "group-a" },
          selector: { kind: "winner" },
        },
        {
          source: { kind: "room_result", roomKey: "group-b" },
          selector: { kind: "winner" },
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
  };
  const compiled = compileCompetitionDsl(JSON.stringify(dsl));
  assert.equal(compiled.success, true);
  if (!compiled.success) throw new Error("fixture compile failed");
  const hash = hashCompetitionDsl(compiled.data.canonicalJson);
  return {
    competitionId: secondCompetitionId,
    data: createCompetitionCompiledDocument({
      name: "하위부",
      ownership: ownership(),
      dsl: compiled.data.dsl,
      canonicalJson: compiled.data.canonicalJson,
      ir: compiled.data.ir,
      hash,
      entries: [],
      runtime: createCompetitionRuntimeTree({
        dslHash: hash,
        ir: compiled.data.ir,
      }),
    }),
    revision: 8,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

function room(
  ownerCompetitionId: string,
  phase: "setup" | "league" | "completed",
): CompetitionRoomSummaryRecord {
  return {
    roomId: `0190f000-0000-7000-8000-${String(roomIdIndex++).padStart(12, "0")}`,
    phase,
    ownershipMode: "competition_owned",
    ownerCompetitionId,
  };
}
