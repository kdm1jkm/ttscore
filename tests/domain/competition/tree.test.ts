import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCompetitionRuntimeMatchesIr,
  createCompetitionRuntimeTree,
} from "../../../src/domain/competition/tree.ts";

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
      participants: [],
    },
    {
      key: "group-b",
      kind: "round_robin" as const,
      slots: 2,
      parentKey: "final",
      depth: 2,
      participants: [],
    },
    {
      key: "final",
      kind: "single_elimination" as const,
      slots: 2,
      parentKey: null,
      depth: 1,
      participants: [],
    },
  ],
};

test("대회 실행 트리는 child-first IR의 parent·children·상태를 고정한다", () => {
  const runtime = createCompetitionRuntimeTree({
    dslHash: "a".repeat(64),
    ir,
  });

  assert.deepEqual(runtime.nodes[0]?.children, []);
  assert.deepEqual(runtime.nodes[2]?.children, ["group-a", "group-b"]);
  assert.equal(runtime.nodes[0]?.status, "pending");
  assert.equal(runtime.status, "running");
  assert.doesNotThrow(() => assertCompetitionRuntimeMatchesIr(runtime, ir));
});

test("대회 실행 트리는 승인된 IR과 다른 parent를 거부한다", () => {
  const runtime = createCompetitionRuntimeTree({
    dslHash: "b".repeat(64),
    ir,
  });
  const altered = {
    ...ir,
    nodes: ir.nodes.map((node) =>
      node.key === "group-a" ? { ...node, parentKey: null } : node,
    ),
  };

  assert.throws(
    () => assertCompetitionRuntimeMatchesIr(runtime, altered),
    /승인된 DSL 구조/,
  );
});
