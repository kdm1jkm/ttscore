import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { compileCompetitionDsl } from "../../src/competition/dsl/compiler.ts";
import {
  canonicalStringify,
  parseCompetitionDslDraft,
} from "../../src/competition/dsl/parser.ts";
import {
  competitionDslTemplateKinds,
  createCompetitionDslTemplate,
} from "../../src/competition/dsl/templates.ts";
import {
  type CompetitionDslDraftV1,
  competitionDslLimits,
} from "../../src/competition/dsl/types.ts";

test("compiler accepts completed versions of all approved templates", () => {
  for (const kind of competitionDslTemplateKinds) {
    const draft = createCompetitionDslTemplate(kind);
    const pending = [draft.root];

    while (pending.length > 0) {
      const node = pending.pop();
      if (!node) continue;
      for (const participant of node.participants) {
        if (participant.selector.kind === "rank") {
          participant.selector.positions = [1, 2];
        }
        if (participant.selector.kind === "balanced_partition") {
          participant.selector.partitionSize = 2;
          participant.selector.emptyPolicy = "allow";
        }
      }
      node.slots = node.participants.reduce((capacity, participant) => {
        if (participant.selector.kind === "all") return capacity + 2;
        if (participant.selector.kind === "balanced_partition") {
          return capacity + (participant.selector.partitionSize ?? 0);
        }
        if (participant.selector.kind === "winner") return capacity + 1;
        return capacity + participant.selector.positions.length;
      }, 0);
      pending.push(...node.children);
    }

    assert.equal(
      compileCompetitionDsl(JSON.stringify(draft)).success,
      true,
      kind,
    );
  }
});

test("the official groups-to-knockout example is executable", () => {
  const documentation = readFileSync(
    new URL("../../../../docs/competition-dsl.md", import.meta.url),
    "utf8",
  );
  const section = documentation.split(
    "## 조별리그에서 본선으로 진행하는 예",
  )[1];
  const json = section?.match(/~~~json\r?\n([\s\S]*?)\r?\n~~~/)?.[1];

  assert.ok(json);
  assert.equal(compileCompetitionDsl(json).success, true);
});

test("compiler creates deterministic child-first IR", () => {
  const dsl = completeGroupsToKnockoutDsl();
  const first = compileCompetitionDsl(JSON.stringify(dsl));
  const second = compileCompetitionDsl(
    JSON.stringify({
      root: dsl.root,
      dslVersion: dsl.dslVersion,
    }),
  );

  assert.equal(first.success, true);
  assert.equal(second.success, true);
  if (!first.success || !second.success) return;

  assert.equal(first.data.canonicalJson, second.data.canonicalJson);
  assert.deepEqual(
    first.data.ir.nodes.map((node) => node.key),
    ["group-a", "group-b", "finals"],
  );
  assert.deepEqual(
    first.data.ir.nodes.map((node) => node.parentKey),
    ["finals", "finals", null],
  );
  assert.deepEqual(
    first.data.ir.nodes.map((node) => node.kind),
    ["round_robin", "round_robin", "single_elimination"],
  );
  for (const node of first.data.ir.nodes) {
    assert.deepEqual(Object.keys(node).sort(), [
      "depth",
      "key",
      "kind",
      "parentKey",
      "participants",
      "slots",
    ]);
  }
});

test("canonical JSON sorts object keys without reordering arrays", () => {
  assert.equal(
    canonicalStringify({ z: 1, a: [{ d: 4, c: 3 }, 2] }),
    '{"a":[{"c":3,"d":4},2],"z":1}',
  );
});

test("compiler rejects duplicate keys and non-descendant result sources", () => {
  const duplicate = completeGroupsToKnockoutDsl();
  duplicate.root.children[1].key = "group-a";
  assertIssue(
    compileCompetitionDsl(JSON.stringify(duplicate)),
    "duplicate_node_key",
  );

  const sibling = completeGroupsToKnockoutDsl();
  sibling.root.children[0].participants = [
    {
      source: { kind: "room_result", roomKey: "group-b" },
      selector: { kind: "winner" },
    },
  ];
  assertIssue(
    compileCompetitionDsl(JSON.stringify(sibling)),
    "invalid_room_result_source",
  );
});

test("compiler rejects invalid partitions and duplicate ranks", () => {
  const partition = completeGroupsToKnockoutDsl();
  const selector = partition.root.children[0].participants[0].selector;
  if (selector.kind !== "balanced_partition") {
    throw new Error("fixture selector mismatch");
  }
  selector.partitionIndex = selector.partitionCount;
  assertIssue(
    compileCompetitionDsl(JSON.stringify(partition)),
    "invalid_partition",
  );

  const rank = completeGroupsToKnockoutDsl();
  const rankSelector = rank.root.participants[0].selector;
  if (rankSelector.kind !== "rank") {
    throw new Error("fixture selector mismatch");
  }
  rankSelector.positions = [1, 1];
  assertIssue(compileCompetitionDsl(JSON.stringify(rank)), "duplicate_rank");
});

test("parser enforces byte, node, and depth budgets before compilation", () => {
  const oversized = " ".repeat(competitionDslLimits.maxBytes + 1);
  assertIssue(parseCompetitionDslDraft(oversized), "too_large");

  const tooMany = minimalUnknownDsl();
  tooMany.root.children = Array.from(
    { length: competitionDslLimits.maxNodes },
    (_, index) => ({ key: `node-${index}`, children: [] }),
  );
  assertIssue(
    parseCompetitionDslDraft(JSON.stringify(tooMany)),
    "too_many_nodes",
  );

  const tooDeep = minimalUnknownDsl();
  let cursor = tooDeep.root;
  for (let depth = 1; depth <= competitionDslLimits.maxDepth; depth += 1) {
    const child: LooseDslNode = { key: `depth-${depth}`, children: [] };
    cursor.children = [child];
    cursor = child;
  }
  assertIssue(parseCompetitionDslDraft(JSON.stringify(tooDeep)), "too_deep");
});

function completeGroupsToKnockoutDsl(): CompetitionDslDraftV1 {
  const partition = (partitionIndex: number) => ({
    source: { kind: "competition_entries" as const },
    selector: {
      kind: "balanced_partition" as const,
      partitionIndex,
      partitionCount: 2,
      partitionSize: 2,
      emptyPolicy: "allow" as const,
    },
  });
  const ranked = (roomKey: string) => ({
    source: { kind: "room_result" as const, roomKey },
    selector: { kind: "rank" as const, positions: [1, 2] },
  });

  return {
    dslVersion: 1 as const,
    root: {
      key: "finals",
      kind: "single_elimination" as const,
      slots: 4,
      participants: [ranked("group-a"), ranked("group-b")],
      children: [
        {
          key: "group-a",
          kind: "round_robin" as const,
          slots: 2,
          participants: [partition(0)],
          children: [],
        },
        {
          key: "group-b",
          kind: "round_robin" as const,
          slots: 2,
          participants: [partition(1)],
          children: [],
        },
      ],
    },
  };
}

type LooseDslNode = { key: string; children: LooseDslNode[] };

function minimalUnknownDsl() {
  return {
    dslVersion: 1,
    root: {
      key: "root",
      children: [] as LooseDslNode[],
    },
  };
}

function assertIssue(
  result:
    | ReturnType<typeof compileCompetitionDsl>
    | ReturnType<typeof parseCompetitionDslDraft>,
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
