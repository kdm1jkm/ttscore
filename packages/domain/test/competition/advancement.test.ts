import assert from "node:assert/strict";
import test from "node:test";
import {
  applyCompetitionRoomResult,
  deriveCompetitionRoomResult,
  resolveReadyCompetitionNodes,
} from "../../src/competition/advancement.ts";
import { createCompetitionRuntimeTree } from "../../src/competition/tree.ts";
import { parseRoomDocument } from "../../src/room/document.ts";

const ids = [
  "0190f000-0000-7000-8000-000000000001",
  "0190f000-0000-7000-8000-000000000002",
  "0190f000-0000-7000-8000-000000000003",
  "0190f000-0000-7000-8000-000000000004",
];
const entries = ids.map((id, index) => ({
  id,
  displayName: `선수${index + 1}`,
  skillLevel: 5,
}));
const ir = {
  dslVersion: 1 as const,
  rootKey: "final",
  nodes: [
    {
      key: "group-a",
      kind: "round_robin" as const,
      slots: 2,
      parentKey: "final",
      depth: 2,
      participants: [
        {
          source: { kind: "competition_entries" as const },
          selector: {
            kind: "balanced_partition" as const,
            partitionIndex: 0,
            partitionCount: 2,
            partitionSize: 2,
            emptyPolicy: "reject" as const,
          },
        },
      ],
    },
    {
      key: "group-b",
      kind: "round_robin" as const,
      slots: 2,
      parentKey: "final",
      depth: 2,
      participants: [
        {
          source: { kind: "competition_entries" as const },
          selector: {
            kind: "balanced_partition" as const,
            partitionIndex: 1,
            partitionCount: 2,
            partitionSize: 2,
            emptyPolicy: "reject" as const,
          },
        },
      ],
    },
    {
      key: "final",
      kind: "single_elimination" as const,
      slots: 2,
      parentKey: null,
      depth: 1,
      participants: [
        {
          source: { kind: "room_result" as const, roomKey: "group-a" },
          selector: { kind: "rank" as const, positions: [1] },
        },
        {
          source: { kind: "room_result" as const, roomKey: "group-b" },
          selector: { kind: "rank" as const, positions: [1] },
        },
      ],
    },
  ],
};

test("child 결과가 순서대로 parent 참가자로 상승한다", () => {
  const initial = resolveReadyCompetitionNodes({
    runtime: createCompetitionRuntimeTree({
      dslHash: "c".repeat(64),
      ir,
    }),
    ir,
    entries,
  });
  assert.deepEqual(initial.readyNodeKeys, ["group-a", "group-b"]);
  assert.deepEqual(initial.runtime.nodes[0]?.participantIds, ids.slice(0, 2));

  let runtime = initial.runtime;
  runtime = {
    ...runtime,
    nodes: runtime.nodes.map((node) =>
      node.nodeKey === "group-a"
        ? {
            ...node,
            status: "room_created" as const,
            room: {
              roomId: "0190f000-0000-7000-8000-000000000010",
              viewCode: "A".repeat(22),
            },
          }
        : node,
    ),
  };
  runtime = {
    ...runtime,
    nodes: runtime.nodes.map((node) =>
      node.nodeKey === "group-b"
        ? {
            ...node,
            status: "room_created" as const,
            room: {
              roomId: "0190f000-0000-7000-8000-000000000011",
              viewCode: "B".repeat(22),
            },
          }
        : node,
    ),
  };

  const groupA = applyCompetitionRoomResult({
    runtime,
    ir,
    entries,
    nodeKey: "group-a",
    roomRevision: 2,
    result: { ranking: [id(0), id(1)] },
  });
  assert.deepEqual(groupA.readyNodeKeys, []);
  const groupB = applyCompetitionRoomResult({
    runtime: groupA.runtime,
    ir,
    entries,
    nodeKey: "group-b",
    roomRevision: 2,
    result: { ranking: [id(2), id(3)] },
  });
  assert.deepEqual(groupB.readyNodeKeys, ["final"]);
  assert.deepEqual(
    groupB.runtime.nodes.find((node) => node.nodeKey === "final")
      ?.participantIds,
    [ids[0], ids[2]],
  );
});

test("동일 Room revision 결과 취합은 멱등이고 중복 참가자 결과는 거부한다", () => {
  const runtime = resolveReadyCompetitionNodes({
    runtime: createCompetitionRuntimeTree({ dslHash: "d".repeat(64), ir }),
    ir,
    entries,
  }).runtime;
  const roomReady = {
    ...runtime,
    nodes: runtime.nodes.map((node) =>
      node.nodeKey === "group-a"
        ? {
            ...node,
            status: "room_created" as const,
            room: {
              roomId: "0190f000-0000-7000-8000-000000000012",
              viewCode: "C".repeat(22),
            },
          }
        : node,
    ),
  };
  const completed = applyCompetitionRoomResult({
    runtime: roomReady,
    ir,
    entries,
    nodeKey: "group-a",
    roomRevision: 4,
    result: { ranking: [id(0), id(1)] },
  });
  const replay = applyCompetitionRoomResult({
    runtime: completed.runtime,
    ir,
    entries,
    nodeKey: "group-a",
    roomRevision: 4,
    result: { ranking: [id(0), id(1)] },
  });
  assert.equal(replay.changed, false);
  assert.throws(
    () =>
      applyCompetitionRoomResult({
        runtime: roomReady,
        ir,
        entries,
        nodeKey: "group-a",
        roomRevision: 4,
        result: { ranking: [id(0), id(0)] },
      }),
    /결과 참가자/,
  );
});

test("완료된 풀리그 Room 결과는 standings 순서로 취합한다", () => {
  const document = parseRoomDocument({
    room: {
      name: "group",
      matchFormat: "FT1",
      phase: "completed",
      pointRule: { targetPoints: 11, winBy: 2 },
      handicap: { enabled: false },
      archived: false,
      scoreMode: "winner_only",
    },
    scheduleKind: "round_robin",
    ownership: { ownershipMode: "standalone" },
    members: entries.slice(0, 3),
    matches: [
      {
        id: "0190f000-0000-7000-8000-000000000020",
        roundIndex: 1,
        sequenceIndex: 1,
        playerA: playerSnapshot(entry(0)),
        playerB: playerSnapshot(entry(1)),
        status: "completed",
        sets: [{ winner: "A" }],
      },
      {
        id: "0190f000-0000-7000-8000-000000000021",
        roundIndex: 1,
        sequenceIndex: 2,
        playerA: playerSnapshot(entry(0)),
        playerB: playerSnapshot(entry(2)),
        status: "completed",
        sets: [{ winner: "A" }],
      },
    ],
  });
  assert.deepEqual(
    deriveCompetitionRoomResult(document).ranking,
    ids.slice(0, 3),
  );
});

test("완료된 4인 토너먼트 Room 결과는 결승전 bracketKey로 우승자부터 취합한다", () => {
  const document = parseRoomDocument({
    room: {
      name: "final-4",
      matchFormat: "FT1",
      phase: "completed",
      pointRule: { targetPoints: 11, winBy: 2 },
      handicap: { enabled: false },
      archived: false,
      scoreMode: "winner_only",
    },
    scheduleKind: "single_elimination",
    ownership: { ownershipMode: "standalone" },
    members: entries,
    bracket: {
      slotCount: 4,
      participantIds: ids,
      matchIds: [
        { key: "1:1", id: "0190f000-0000-7000-8000-000000000031" },
        { key: "1:2", id: "0190f000-0000-7000-8000-000000000032" },
        { key: "2:1", id: "0190f000-0000-7000-8000-000000000033" },
      ],
    },
    matches: [
      {
        id: "0190f000-0000-7000-8000-000000000031",
        roundIndex: 1,
        sequenceIndex: 1,
        playerA: playerSnapshot(entry(0)),
        playerB: playerSnapshot(entry(1)),
        status: "completed",
        sets: [{ winner: "A" }],
      },
      {
        id: "0190f000-0000-7000-8000-000000000032",
        roundIndex: 1,
        sequenceIndex: 2,
        playerA: playerSnapshot(entry(2)),
        playerB: playerSnapshot(entry(3)),
        status: "completed",
        sets: [{ winner: "B" }],
      },
      {
        id: "0190f000-0000-7000-8000-000000000033",
        roundIndex: 2,
        sequenceIndex: 3,
        playerA: playerSnapshot(entry(0)),
        playerB: playerSnapshot(entry(3)),
        status: "completed",
        sets: [{ winner: "B" }],
      },
    ],
  });
  assert.deepEqual(deriveCompetitionRoomResult(document).ranking, [
    id(3),
    id(0),
    id(1),
    id(2),
  ]);
});

function playerSnapshot(entry: (typeof entries)[number]) {
  return {
    memberId: entry.id,
    displayName: entry.displayName,
    skillLevel: entry.skillLevel,
  };
}

function id(index: number) {
  const value = ids[index];
  if (!value) throw new Error("테스트 참가자 ID가 없습니다.");
  return value;
}

function entry(index: number) {
  const value = entries[index];
  if (!value) throw new Error("테스트 참가 엔트리가 없습니다.");
  return value;
}
