import type { CompetitionDslV1 } from "../../src/domain/competition-dsl-types.ts";
import type { CompetitionEntry } from "../../src/domain/competition-tree.ts";

export const llmPasteCompetitionDslFixture = {
  dslVersion: 1,
  root: {
    key: "finals",
    kind: "single_elimination",
    slots: 4,
    participants: [
      {
        source: { kind: "room_result", roomKey: "group-a" },
        selector: { kind: "rank", positions: [1, 2] },
      },
      {
        source: { kind: "room_result", roomKey: "group-b" },
        selector: { kind: "rank", positions: [1, 2] },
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
              emptyPolicy: "allow",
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
              emptyPolicy: "allow",
            },
          },
        ],
        children: [],
      },
    ],
  },
} as const satisfies CompetitionDslV1;

export const llmPasteCompetitionDslJson = JSON.stringify(
  llmPasteCompetitionDslFixture,
  null,
  2,
);

export const llmPasteCompetitionEntries: CompetitionEntry[] = [
  {
    id: "0190f000-0000-7000-8000-000000000101",
    displayName: "김선수",
    skillLevel: 7,
    affiliation: "청팀",
  },
  {
    id: "0190f000-0000-7000-8000-000000000102",
    displayName: "이선수",
    skillLevel: 6,
    affiliation: "청팀",
  },
  {
    id: "0190f000-0000-7000-8000-000000000103",
    displayName: "박선수",
    skillLevel: 5,
    affiliation: "백팀",
  },
  {
    id: "0190f000-0000-7000-8000-000000000104",
    displayName: "최선수",
    skillLevel: 8,
    affiliation: "백팀",
  },
];
