import assert from "node:assert/strict";
import test from "node:test";
import { compileCompetitionDsl } from "../../src/competition/dsl/compiler.ts";
import type { CompetitionDslDraftV1 } from "../../src/competition/dsl/types.ts";

test("16개의 3인 조에서 1·2등을 모아 32강을 구성한다", () => {
  const result = compileCompetitionDsl(
    JSON.stringify(repeatedGroupsToKnockout()),
  );

  assert.equal(result.success, true);
  if (!result.success) return;

  assert.equal(result.data.ir.nodes.length, 17);
  assert.deepEqual(
    result.data.ir.nodes.slice(0, 3).map((node) => node.key),
    ["group-01", "group-02", "group-03"],
  );
  const finals = result.data.ir.nodes.at(-1);
  assert.equal(finals?.key, "finals");
  assert.equal(finals?.slots, 32);
  assert.equal(finals?.participants.length, 16);
  assert.deepEqual(finals?.participants[0], {
    source: { kind: "room_result", roomKey: "group-01" },
    selector: { kind: "rank", positions: [1, 2] },
  });
  assert.deepEqual(finals?.participants.at(-1), {
    source: { kind: "room_result", roomKey: "group-16" },
    selector: { kind: "rank", positions: [1, 2] },
  });
});

test("source cardinality와 Room slots가 다르면 실행할 수 없다", () => {
  const value = repeatedGroupsToKnockout();
  value.root.slots = 16;
  assertIssue(
    compileCompetitionDsl(JSON.stringify(value)),
    "slot_capacity_mismatch",
  );

  const rankOutOfRange = repeatedGroupsToKnockout();
  const rankSource = rankOutOfRange.root.participants[0];
  assert.ok(rankSource?.selector.kind === "rank_per_repeat");
  rankSource.selector.positions = [1, 4];
  assertIssue(
    compileCompetitionDsl(JSON.stringify(rankOutOfRange)),
    "rank_out_of_range",
  );
});

test("single elimination은 2의 거듭제곱 slot만 허용한다", () => {
  const value = repeatedGroupsToKnockout();
  value.root.slots = 24;
  assertIssue(
    compileCompetitionDsl(JSON.stringify(value)),
    "single_elimination_slots_not_power_of_two",
  );
});

test("repeat_index는 반복 node 내부 partition에만 사용할 수 있다", () => {
  const value = repeatedGroupsToKnockout();
  value.root.participants = [
    {
      source: { kind: "competition_entries" },
      selector: {
        kind: "balanced_partition",
        partitionIndex: { kind: "repeat_index" },
        partitionCount: 16,
        partitionSize: 32,
        emptyPolicy: "allow",
      },
    },
  ];
  value.root.slots = 32;
  assertIssue(
    compileCompetitionDsl(JSON.stringify(value)),
    "repeat_index_outside_repeat",
  );
});

test("같은 partition을 중복 사용하거나 repeat을 중첩할 수 없다", () => {
  const duplicatePartition = repeatedGroupsToKnockout();
  duplicatePartition.root.children.push({
    key: "another-group",
    kind: "round_robin",
    slots: 3,
    participants: [
      {
        source: { kind: "competition_entries" },
        selector: {
          kind: "balanced_partition",
          partitionIndex: 0,
          partitionCount: 16,
          partitionSize: 3,
          emptyPolicy: "allow",
        },
      },
    ],
    children: [],
  });
  assertIssue(
    compileCompetitionDsl(JSON.stringify(duplicatePartition)),
    "partition_overlap",
  );

  const nested = repeatedGroupsToKnockout();
  const repeatedGroup = nested.root.children[0];
  assert.ok(repeatedGroup);
  repeatedGroup.children = [
    {
      key: "nested",
      kind: "round_robin",
      slots: 3,
      repeat: 2,
      participants: [
        {
          source: { kind: "competition_entries" },
          selector: {
            kind: "balanced_partition",
            partitionIndex: { kind: "repeat_index" },
            partitionCount: 2,
            partitionSize: 3,
            emptyPolicy: "allow",
          },
        },
      ],
      children: [],
    },
  ];
  assertIssue(
    compileCompetitionDsl(JSON.stringify(nested)),
    "nested_repeat_not_supported",
  );
});

function repeatedGroupsToKnockout(): CompetitionDslDraftV1 {
  return {
    dslVersion: 1 as const,
    root: {
      key: "finals",
      kind: "single_elimination" as const,
      slots: 32,
      participants: [
        {
          source: { kind: "room_result" as const, roomKey: "group" },
          selector: {
            kind: "rank_per_repeat" as const,
            positions: [1, 2],
          },
        },
      ],
      children: [
        {
          key: "group",
          kind: "round_robin" as const,
          slots: 3,
          repeat: 16,
          participants: [
            {
              source: { kind: "competition_entries" as const },
              selector: {
                kind: "balanced_partition" as const,
                partitionIndex: { kind: "repeat_index" as const },
                partitionCount: 16,
                partitionSize: 3,
                emptyPolicy: "allow" as const,
              },
            },
          ],
          children: [],
        },
      ],
    },
  };
}

function assertIssue(
  result: ReturnType<typeof compileCompetitionDsl>,
  code: string,
) {
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(
      result.issues.some((issue) => issue.code === code),
      `${code}: ${JSON.stringify(result.issues)}`,
    );
  }
}
