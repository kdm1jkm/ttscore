import assert from "node:assert/strict";
import test from "node:test";
import type { CompetitionDslIrV1 } from "../../../src/domain/competition/dsl/types.ts";
import { createCompetitionRoomPlan } from "../../../src/domain/competition/room-plan.ts";

const competitionId = "0190f000-0000-7000-8000-000000000001";
const viewCode = "A".repeat(22);

function ir(): CompetitionDslIrV1 {
  return {
    dslVersion: 1,
    rootKey: "final",
    nodes: [
      {
        key: "group-1",
        kind: "round_robin",
        slots: 3,
        parentKey: "final",
        depth: 2,
        participants: [
          {
            source: { kind: "competition_entries" },
            selector: {
              kind: "balanced_partition",
              partitionIndex: 0,
              partitionCount: 2,
              partitionSize: 3,
              emptyPolicy: "allow",
            },
          },
        ],
      },
      {
        key: "group-2",
        kind: "round_robin",
        slots: 3,
        parentKey: "final",
        depth: 2,
        participants: [
          {
            source: { kind: "competition_entries" },
            selector: {
              kind: "balanced_partition",
              partitionIndex: 1,
              partitionCount: 2,
              partitionSize: 3,
              emptyPolicy: "allow",
            },
          },
        ],
      },
      {
        key: "final",
        kind: "single_elimination",
        slots: 2,
        parentKey: null,
        depth: 1,
        participants: [
          {
            source: { kind: "room_result", roomKey: "group-1" },
            selector: { kind: "winner" },
          },
          {
            source: { kind: "room_result", roomKey: "group-2" },
            selector: { kind: "winner" },
          },
        ],
      },
    ],
  };
}

test("compiled IR becomes deterministic child-first room plan", () => {
  const input = {
    competitionId,
    competitionViewCode: viewCode,
    competitionName: "Summer Cup",
    ir: ir(),
  };
  const first = createCompetitionRoomPlan(input);
  const second = createCompetitionRoomPlan(input);

  assert.deepEqual(first, second);
  assert.deepEqual(first.executionOrder, ["group-1", "group-2", "final"]);
  assert.equal(first.nodes[2]?.scheduleKind, "single_elimination");
  assert.equal(first.nodes[2]?.parentKey, null);
  assert.ok(
    first.nodes.every(
      (node) =>
        node.ownership.ownershipMode === "competition_owned" &&
        node.ownership.ownerCompetitionId === competitionId,
    ),
  );
  assert.equal("accessCodes" in first, false);
});

test("plan rejects broken parent order and metadata", () => {
  const broken = ir();
  const root = broken.nodes[2];
  const firstChild = broken.nodes[0];
  const secondChild = broken.nodes[1];
  assert.ok(root && firstChild && secondChild);
  broken.nodes = [root, firstChild, secondChild];
  assert.throws(() =>
    createCompetitionRoomPlan({
      competitionId,
      competitionViewCode: viewCode,
      competitionName: "Summer Cup",
      ir: broken,
    }),
  );
  assert.throws(() =>
    createCompetitionRoomPlan({
      competitionId: "not-a-uuid",
      competitionViewCode: viewCode,
      competitionName: "Summer Cup",
      ir: ir(),
    }),
  );
});
