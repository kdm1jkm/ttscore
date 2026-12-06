import { issue } from "./parser.ts";
import type {
  CompetitionDslCompiledNode,
  CompetitionDslCompiledParticipantSource,
  CompetitionDslIssue,
  CompetitionDslNodeV1,
  CompetitionDslPartitionIndex,
  CompetitionDslV1,
  CompiledCompetitionDslV1,
} from "./types.ts";
import { competitionDslLimits } from "./types.ts";

type NodePath = Array<string | number>;

type TemplateInfo = {
  node: CompetitionDslNodeV1;
  path: NodePath;
  parentKey: string | null;
};

type ExpandedNode = {
  key: string;
  templateKey: string;
  kind: CompetitionDslNodeV1["kind"];
  slots: number;
  parentKey: string | null;
  depth: number;
  repeatIndex: number | null;
  participants: CompetitionDslCompiledParticipantSource[];
};

export type ExpandedGraph = {
  rootKey: string;
  nodes: ExpandedNode[];
  nodesByKey: Map<string, ExpandedNode>;
  nodesByTemplate: Map<string, ExpandedNode[]>;
  childrenByParent: Map<string, string[]>;
};

export function collectTemplates(dsl: CompetitionDslV1): {
  templates: Map<string, TemplateInfo>;
  parentKeys: Map<string, string | null>;
  issues: CompetitionDslIssue[];
} {
  const templates = new Map<string, TemplateInfo>();
  const parentKeys = new Map<string, string | null>();
  const issues: CompetitionDslIssue[] = [];
  const pending: Array<{
    node: CompetitionDslNodeV1;
    path: NodePath;
    parentKey: string | null;
    insideRepeat: boolean;
  }> = [
    { node: dsl.root, path: ["root"], parentKey: null, insideRepeat: false },
  ];

  while (pending.length > 0 && issues.length < competitionDslLimits.maxErrors) {
    const current = pending.pop();
    if (!current) continue;

    if (templates.has(current.node.key)) {
      issues.push(
        issue(
          "duplicate_node_key",
          `node key '${current.node.key}'가 중복되었습니다.`,
          [...current.path, "key"],
        ),
      );
      continue;
    }

    templates.set(current.node.key, {
      node: current.node,
      path: current.path,
      parentKey: current.parentKey,
    });
    parentKeys.set(current.node.key, current.parentKey);

    if (current.insideRepeat && current.node.repeat !== undefined) {
      issues.push(
        issue(
          "nested_repeat_not_supported",
          "v1에서는 repeat 안에 또 다른 repeat을 선언할 수 없습니다.",
          [...current.path, "repeat"],
        ),
      );
    }

    if (
      current.node.repeat !== undefined &&
      current.node.key.length + 3 > competitionDslLimits.maxKeyLength
    ) {
      issues.push(
        issue(
          "expanded_key_too_long",
          "repeat node의 확장 key가 최대 길이를 초과합니다.",
          [...current.path, "key"],
        ),
      );
    }

    for (let index = current.node.children.length - 1; index >= 0; index -= 1) {
      const child = current.node.children[index];
      if (!child) continue;
      pending.push({
        node: child,
        path: [...current.path, "children", index],
        parentKey: current.node.key,
        insideRepeat: current.insideRepeat || current.node.repeat !== undefined,
      });
    }
  }

  return { templates, parentKeys, issues };
}

export function expandGraph(
  templates: Map<string, TemplateInfo>,
): ExpandedGraph {
  const rootInfo = [...templates.values()].find(
    (value) => value.parentKey === null,
  );
  const nodes: ExpandedNode[] = [];
  const nodesByKey = new Map<string, ExpandedNode>();
  const nodesByTemplate = new Map<string, ExpandedNode[]>();
  const childrenByParent = new Map<string, string[]>();

  if (!rootInfo) {
    return {
      rootKey: "",
      nodes,
      nodesByKey,
      nodesByTemplate,
      childrenByParent,
    };
  }

  function visit(
    info: TemplateInfo,
    parentKey: string | null,
    depth: number,
    repeatIndex: number | null,
  ) {
    const repeat = info.node.repeat;
    const indexes =
      repeat === undefined
        ? [null]
        : Array.from({ length: repeat }, (_, index) => index);

    for (const index of indexes) {
      const currentRepeatIndex = index ?? repeatIndex;
      const key =
        index === null
          ? repeatIndex === null
            ? info.node.key
            : concreteKey(info.node.key, repeatIndex)
          : concreteKey(info.node.key, index);
      const node: ExpandedNode = {
        key,
        templateKey: info.node.key,
        kind: info.node.kind,
        slots: info.node.slots,
        parentKey,
        depth,
        repeatIndex: currentRepeatIndex,
        participants: [],
      };
      nodes.push(node);
      nodesByKey.set(key, node);
      const byTemplate = nodesByTemplate.get(info.node.key) ?? [];
      byTemplate.push(node);
      nodesByTemplate.set(info.node.key, byTemplate);
      if (parentKey !== null) {
        const children = childrenByParent.get(parentKey) ?? [];
        children.push(key);
        childrenByParent.set(parentKey, children);
      }

      for (const child of info.node.children) {
        const childInfo = templates.get(child.key);
        if (childInfo) visit(childInfo, key, depth + 1, currentRepeatIndex);
      }
    }
  }

  visit(rootInfo, null, 1, null);
  return {
    rootKey: rootInfo.node.key,
    nodes,
    nodesByKey,
    nodesByTemplate,
    childrenByParent,
  };
}

export function validateExpandedGraph(
  graph: ExpandedGraph,
): CompetitionDslIssue[] {
  const issues: CompetitionDslIssue[] = [];
  const roots = graph.nodes.filter((node) => node.parentKey === null);
  if (roots.length !== 1 || roots[0]?.key !== graph.rootKey) {
    issues.push(
      issue(
        "invalid_root_count",
        "확장 graph에는 root가 정확히 하나 있어야 합니다.",
        ["root"],
      ),
    );
  }

  for (const node of graph.nodes) {
    if (node.parentKey !== null && !graph.nodesByKey.has(node.parentKey)) {
      issues.push(
        issue(
          "disconnected_graph",
          "확장 graph의 모든 node는 존재하는 하나의 parent에 연결되어야 합니다.",
          ["root"],
        ),
      );
    }
  }

  const visited = new Set<string>();
  const pending = [graph.rootKey];
  while (pending.length > 0) {
    const key = pending.pop();
    if (!key || visited.has(key)) continue;
    visited.add(key);
    pending.push(...(graph.childrenByParent.get(key) ?? []));
  }
  if (visited.size !== graph.nodes.length) {
    issues.push(
      issue(
        "disconnected_graph",
        "확장 graph가 하나의 tree로 연결되어야 합니다.",
        ["root"],
      ),
    );
  }
  return issues;
}

export function validateRoomKind(
  node: ExpandedNode,
  path: NodePath,
  issues: CompetitionDslIssue[],
) {
  if (
    node.kind === "single_elimination" &&
    (node.slots < 2 || (node.slots & (node.slots - 1)) !== 0)
  ) {
    issues.push(
      issue(
        "single_elimination_slots_not_power_of_two",
        "single_elimination slots는 2 이상의 2의 거듭제곱이어야 합니다.",
        [...path, "slots"],
      ),
    );
  }
}

export function resolvePartitionIndex(
  value: CompetitionDslPartitionIndex,
  repeatIndex: number | null,
  path: NodePath,
  issues: CompetitionDslIssue[],
): number | null {
  if (typeof value === "number") return value;
  if (repeatIndex === null) {
    issues.push(
      issue(
        "repeat_index_outside_repeat",
        "repeat_index는 repeat node 내부에서만 사용할 수 있습니다.",
        [...path, "selector", "partitionIndex"],
      ),
    );
    return null;
  }
  return repeatIndex;
}

export function resolveRoomTargets(
  targetInfo: CompetitionDslNodeV1,
  current: ExpandedNode,
  graph: ExpandedGraph,
  selectorKind: "rank" | "rank_per_repeat" | "winner",
  path: NodePath,
  issues: CompetitionDslIssue[],
): ExpandedNode[] {
  const candidates = graph.nodesByTemplate.get(targetInfo.key) ?? [];
  if (targetInfo.repeat !== undefined) {
    if (selectorKind === "rank_per_repeat" || selectorKind === "winner") {
      return candidates;
    }
    return [];
  }
  if (candidates.length === 1) return candidates;
  if (current.repeatIndex !== null) {
    const candidate = candidates.find(
      (value) => value.repeatIndex === current.repeatIndex,
    );
    if (candidate) return [candidate];
  }
  issues.push(
    issue(
      "ambiguous_repeat_source",
      "반복 context에서 여러 concrete Room이 되는 source는 명시적으로 반복 순위를 선택해야 합니다.",
      [...path, "source", "roomKey"],
    ),
  );
  return [];
}

export function isStrictDescendant(
  targetKey: string,
  currentKey: string,
  parentKeys: Map<string, string | null>,
): boolean {
  let parent = parentKeys.get(targetKey) ?? null;
  while (parent !== null) {
    if (parent === currentKey) return true;
    parent = parentKeys.get(parent) ?? null;
  }
  return false;
}

export function compileIr(
  graph: ExpandedGraph,
): CompiledCompetitionDslV1["ir"] {
  const nodes: CompetitionDslCompiledNode[] = [];

  function visit(key: string) {
    for (const childKey of graph.childrenByParent.get(key) ?? []) {
      visit(childKey);
    }
    const node = graph.nodesByKey.get(key);
    if (!node) return;
    nodes.push({
      key: node.key,
      kind: node.kind,
      slots: node.slots,
      parentKey: node.parentKey,
      depth: node.depth,
      participants: structuredClone(node.participants),
    });
  }

  visit(graph.rootKey);
  return {
    dslVersion: 1,
    rootKey: graph.rootKey,
    nodes,
  };
}

function concreteKey(key: string, index: number): string {
  return `${key}-${String(index + 1).padStart(2, "0")}`;
}
