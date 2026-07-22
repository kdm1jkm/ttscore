import type { z } from "zod";
import {
  competitionDslDraftV1Schema,
  competitionDslV1Schema,
} from "./competition-dsl-schema.ts";
import type {
  CompetitionDslDraftV1,
  CompetitionDslPartitionIndex,
} from "./competition-dsl-types.ts";
import {
  type CompetitionDslCompiledNode,
  type CompetitionDslCompiledParticipantSource,
  type CompetitionDslIssue,
  type CompetitionDslNodeV1,
  type CompetitionDslResult,
  type CompetitionDslV1,
  type CompiledCompetitionDslV1,
  competitionDslLimits,
} from "./competition-dsl-types.ts";

const textEncoder = new TextEncoder();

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

type ExpandedGraph = {
  rootKey: string;
  nodes: ExpandedNode[];
  nodesByKey: Map<string, ExpandedNode>;
  nodesByTemplate: Map<string, ExpandedNode[]>;
  childrenByParent: Map<string, string[]>;
};

export function parseCompetitionDslDraft(
  text: string,
): CompetitionDslResult<CompetitionDslDraftV1> {
  const parsed = parseJsonWithinBudget(text);
  if (!parsed.success) {
    return parsed;
  }

  const budgetIssues = validateTreeBudget(parsed.data);
  if (budgetIssues.length > 0) {
    return failure(budgetIssues);
  }

  const draft = competitionDslDraftV1Schema.safeParse(parsed.data);
  return draft.success
    ? { success: true, data: draft.data }
    : failure(zodIssues(draft.error.issues));
}

export function compileCompetitionDsl(
  text: string,
): CompetitionDslResult<CompiledCompetitionDslV1> {
  const parsed = parseJsonWithinBudget(text);
  if (!parsed.success) {
    return parsed;
  }

  const budgetIssues = validateTreeBudget(parsed.data);
  if (budgetIssues.length > 0) {
    return failure(budgetIssues);
  }

  const executable = competitionDslV1Schema.safeParse(parsed.data);
  if (!executable.success) {
    return failure(zodIssues(executable.error.issues));
  }

  const semantic = validateSemantics(executable.data);
  if (!semantic.success) {
    return semantic;
  }

  const canonicalJson = canonicalStringify(executable.data);
  return {
    success: true,
    data: {
      dsl: executable.data,
      canonicalJson,
      ir: compileIr(semantic.data),
    },
  };
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortJsonValue(value));
}

function parseJsonWithinBudget(text: string): CompetitionDslResult<unknown> {
  if (textEncoder.encode(text).byteLength > competitionDslLimits.maxBytes) {
    return failure([
      issue(
        "too_large",
        `DSL은 ${competitionDslLimits.maxBytes}바이트 이하여야 합니다.`,
      ),
    ]);
  }

  if (/javascript:|<script|__proto__|select\s+.+\s+from/i.test(text)) {
    return failure([
      issue(
        "unsafe_input",
        "DSL에는 코드나 SQL처럼 해석될 수 있는 문자열을 넣을 수 없습니다.",
      ),
    ]);
  }

  try {
    return { success: true, data: JSON.parse(text) };
  } catch {
    return failure([issue("invalid_json", "올바른 JSON 형식이 아닙니다.")]);
  }
}

function validateTreeBudget(value: unknown): CompetitionDslIssue[] {
  if (!isRecord(value) || !isRecord(value.root)) {
    return [];
  }

  let expandedNodeCount = 0;
  const pending: Array<{
    node: unknown;
    depth: number;
    multiplier: number;
  }> = [{ node: value.root, depth: 1, multiplier: 1 }];

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || !isRecord(current.node)) {
      continue;
    }

    const repeat =
      typeof current.node.repeat === "number" &&
      Number.isInteger(current.node.repeat) &&
      current.node.repeat > 1
        ? current.node.repeat
        : 1;
    const multiplier = current.multiplier * repeat;
    expandedNodeCount += multiplier;

    if (expandedNodeCount > competitionDslLimits.maxNodes) {
      return [
        issue(
          "too_many_nodes",
          `확장된 경기방 node는 ${competitionDslLimits.maxNodes}개 이하여야 합니다.`,
          ["root"],
        ),
      ];
    }
    if (current.depth > competitionDslLimits.maxDepth) {
      return [
        issue(
          "too_deep",
          `내부 트리 깊이는 ${competitionDslLimits.maxDepth} 이하여야 합니다.`,
          ["root"],
        ),
      ];
    }

    if (Array.isArray(current.node.children)) {
      for (const child of current.node.children) {
        pending.push({ node: child, depth: current.depth + 1, multiplier });
      }
    }
  }

  return [];
}

function validateSemantics(
  dsl: CompetitionDslV1,
): CompetitionDslResult<ExpandedGraph> {
  const collected = collectTemplates(dsl);
  if (collected.issues.length > 0) {
    return failure(collected.issues);
  }

  if (dsl.root.repeat !== undefined) {
    return failure([
      issue(
        "root_cannot_repeat",
        "root는 반복할 수 없습니다. 반복 node는 root의 자식으로 선언해야 합니다.",
        ["root", "repeat"],
      ),
    ]);
  }

  const graph = expandGraph(collected.templates);
  const graphIssues = validateExpandedGraph(graph);
  if (graphIssues.length > 0) {
    return failure(graphIssues);
  }

  const issues: CompetitionDslIssue[] = [];
  const usedCompetitionPartitions = new Set<string>();
  let competitionEntriesUsed = false;
  let allCompetitionEntriesUsed = false;

  for (const expandedNode of graph.nodes) {
    if (issues.length >= competitionDslLimits.maxErrors) break;

    const info = collected.templates.get(expandedNode.templateKey);
    if (!info) continue;

    validateRoomKind(expandedNode, info.path, issues);
    const normalized: CompetitionDslCompiledParticipantSource[] = [];
    const localRoomSelections = new Set<string>();
    let knownCapacity = 0;
    let hasUnknownCapacity = false;
    let hasAllEntries = false;

    for (const [index, participant] of info.node.participants.entries()) {
      if (issues.length >= competitionDslLimits.maxErrors) break;
      const participantPath = [...info.path, "participants", index];

      if (participant.source.kind === "competition_entries") {
        competitionEntriesUsed = true;
        if (participant.selector.kind === "all") {
          hasAllEntries = true;
          hasUnknownCapacity = true;
          if (allCompetitionEntriesUsed || usedCompetitionPartitions.size > 0) {
            issues.push(
              issue(
                "competition_source_overlap",
                "competition_entries 전체 source와 분할 source는 함께 사용할 수 없습니다.",
                participantPath,
              ),
            );
          }
          allCompetitionEntriesUsed = true;
          normalized.push({
            source: { kind: "competition_entries" },
            selector: { kind: "all" },
          });
          continue;
        }

        if (participant.selector.kind !== "balanced_partition") {
          continue;
        }

        if (hasAllEntries || allCompetitionEntriesUsed) {
          issues.push(
            issue(
              "competition_source_overlap",
              "competition_entries 전체 source와 분할 source는 함께 사용할 수 없습니다.",
              participantPath,
            ),
          );
        }

        const partitionIndex = resolvePartitionIndex(
          participant.selector.partitionIndex,
          expandedNode.repeatIndex,
          participantPath,
          issues,
        );
        if (partitionIndex === null) continue;

        if (
          partitionIndex >= participant.selector.partitionCount ||
          participant.selector.partitionCount < 2
        ) {
          issues.push(
            issue(
              "invalid_partition",
              "partitionIndex는 partitionCount보다 작아야 합니다.",
              [...participantPath, "selector", "partitionIndex"],
            ),
          );
          continue;
        }

        const partitionKey = `${participant.selector.partitionCount}:${partitionIndex}`;
        if (usedCompetitionPartitions.has(partitionKey)) {
          issues.push(
            issue(
              "partition_overlap",
              "같은 competition entries partition을 여러 node에서 사용할 수 없습니다.",
              [...participantPath, "selector"],
            ),
          );
        }
        usedCompetitionPartitions.add(partitionKey);
        knownCapacity += participant.selector.partitionSize;
        normalized.push({
          source: { kind: "competition_entries" },
          selector: {
            kind: "balanced_partition",
            partitionIndex,
            partitionCount: participant.selector.partitionCount,
            partitionSize: participant.selector.partitionSize,
            emptyPolicy: participant.selector.emptyPolicy,
          },
        });
        continue;
      }

      const targetInfo = collected.templates.get(participant.source.roomKey);
      if (!targetInfo) {
        issues.push(
          issue(
            "unknown_room_result_source",
            "room_result source가 존재하지 않는 node를 참조합니다.",
            [...participantPath, "source", "roomKey"],
          ),
        );
        continue;
      }

      if (
        !isStrictDescendant(
          targetInfo.node.key,
          info.node.key,
          collected.parentKeys,
        )
      ) {
        issues.push(
          issue(
            "invalid_room_result_source",
            "room_result source는 현재 node의 descendant여야 합니다.",
            [...participantPath, "source", "roomKey"],
          ),
        );
        continue;
      }

      const selector = participant.selector;
      if (
        selector.kind !== "rank" &&
        selector.kind !== "rank_per_repeat" &&
        selector.kind !== "winner"
      ) {
        continue;
      }
      if (
        (selector.kind === "rank" || selector.kind === "rank_per_repeat") &&
        new Set(selector.positions).size !== selector.positions.length
      ) {
        issues.push(
          issue("duplicate_rank", "rank positions는 중복될 수 없습니다.", [
            ...participantPath,
            "selector",
            "positions",
          ]),
        );
        continue;
      }

      if (
        selector.kind === "rank_per_repeat" &&
        targetInfo.node.repeat === undefined
      ) {
        issues.push(
          issue(
            "repeat_selector_requires_repeat",
            "rank_per_repeat은 repeat이 선언된 descendant에서만 사용할 수 있습니다.",
            [...participantPath, "selector", "kind"],
          ),
        );
        continue;
      }
      if (selector.kind === "rank" && targetInfo.node.repeat !== undefined) {
        issues.push(
          issue(
            "rank_requires_repeat_selector",
            "반복 descendant의 순위를 고를 때는 rank_per_repeat을 사용해야 합니다.",
            [...participantPath, "selector", "kind"],
          ),
        );
        continue;
      }

      const concreteTargets = resolveRoomTargets(
        targetInfo.node,
        expandedNode,
        graph,
        selector.kind,
        participantPath,
        issues,
      );
      if (concreteTargets.length === 0) continue;

      const positions =
        selector.kind === "rank" || selector.kind === "rank_per_repeat"
          ? selector.positions
          : [];
      for (const target of concreteTargets) {
        if (selector.kind === "rank" || selector.kind === "rank_per_repeat") {
          for (const position of positions) {
            if (position > target.slots) {
              issues.push(
                issue(
                  "rank_out_of_range",
                  `rank ${position}은 source node의 slots ${target.slots}를 초과합니다.`,
                  [...participantPath, "selector", "positions"],
                ),
              );
            }
            const selectionKey = `${target.key}:rank:${position}`;
            if (localRoomSelections.has(selectionKey)) {
              issues.push(
                issue(
                  "source_overlap",
                  "같은 Room 결과의 rank를 여러 번 입력으로 사용할 수 없습니다.",
                  participantPath,
                ),
              );
            }
            localRoomSelections.add(selectionKey);
            knownCapacity += 1;
          }
        } else {
          const selectionKey = `${target.key}:winner`;
          if (localRoomSelections.has(selectionKey)) {
            issues.push(
              issue(
                "source_overlap",
                "같은 Room 결과의 winner를 여러 번 입력으로 사용할 수 없습니다.",
                participantPath,
              ),
            );
          }
          localRoomSelections.add(selectionKey);
          knownCapacity += 1;
        }

        normalized.push({
          source: { kind: "room_result", roomKey: target.key },
          selector:
            selector.kind === "winner"
              ? { kind: "winner" }
              : { kind: "rank", positions: [...selector.positions] },
        });
      }
    }

    if (hasAllEntries && info.node.participants.length !== 1) {
      issues.push(
        issue(
          "all_source_must_be_only_participant",
          "competition_entries all은 node의 유일한 participant source여야 합니다.",
          [...info.path, "participants"],
        ),
      );
    }
    if (!hasUnknownCapacity && knownCapacity !== expandedNode.slots) {
      issues.push(
        issue(
          "slot_capacity_mismatch",
          `participant source capacity ${knownCapacity}와 slots ${expandedNode.slots}가 일치해야 합니다.`,
          [...info.path, "slots"],
        ),
      );
    }

    expandedNode.participants = normalized;
  }

  if (
    competitionEntriesUsed &&
    usedCompetitionPartitions.size > 0 &&
    issues.length === 0
  ) {
    const partitionCounts = new Set<number>();
    for (const key of usedCompetitionPartitions) {
      partitionCounts.add(Number(key.split(":")[0]));
    }
    if (partitionCounts.size > 1) {
      issues.push(
        issue(
          "partition_scheme_mismatch",
          "competition entries 분할 source는 하나의 partitionCount 체계만 사용해야 합니다.",
          ["root"],
        ),
      );
    }
  }

  return issues.length > 0 ? failure(issues) : { success: true, data: graph };
}

function collectTemplates(dsl: CompetitionDslV1): {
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

function expandGraph(templates: Map<string, TemplateInfo>): ExpandedGraph {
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

function validateExpandedGraph(graph: ExpandedGraph): CompetitionDslIssue[] {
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

function validateRoomKind(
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

function resolvePartitionIndex(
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

function resolveRoomTargets(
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

function isStrictDescendant(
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

function compileIr(graph: ExpandedGraph): CompiledCompetitionDslV1["ir"] {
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

function zodIssues(issues: z.core.$ZodIssue[]): CompetitionDslIssue[] {
  return issues.slice(0, competitionDslLimits.maxErrors).map((value) =>
    issue(
      `schema_${value.code}`,
      "DSL 값이 schema 조건을 충족하지 않습니다.",
      value.path.map((part) =>
        typeof part === "symbol" ? (part.description ?? "symbol") : part,
      ),
    ),
  );
}

function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonValue);
  }
  if (!isRecord(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortJsonValue(value[key])]),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function issue(
  code: string,
  message: string,
  path: NodePath = [],
): CompetitionDslIssue {
  return { code, message, path };
}

function failure<T>(issues: CompetitionDslIssue[]): CompetitionDslResult<T> {
  return {
    success: false,
    issues: issues.slice(0, competitionDslLimits.maxErrors),
  };
}
