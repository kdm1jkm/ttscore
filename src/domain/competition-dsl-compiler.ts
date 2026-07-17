import type { z } from "zod";
import {
  competitionDslDraftV1Schema,
  competitionDslV1Schema,
} from "./competition-dsl-schema.ts";
import {
  type CompetitionDslDraftV1,
  type CompetitionDslIssue,
  type CompetitionDslNodeV1,
  type CompetitionDslResult,
  type CompetitionDslV1,
  type CompiledCompetitionDslV1,
  competitionDslLimits,
} from "./competition-dsl-types.ts";

const textEncoder = new TextEncoder();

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

  const semanticIssues = validateSemantics(executable.data);
  if (semanticIssues.length > 0) {
    return failure(semanticIssues);
  }

  const canonicalJson = canonicalStringify(executable.data);
  return {
    success: true,
    data: {
      dsl: executable.data,
      canonicalJson,
      ir: compileIr(executable.data),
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

  let nodeCount = 0;
  const pending: Array<{ node: unknown; depth: number }> = [
    { node: value.root, depth: 1 },
  ];

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || !isRecord(current.node)) {
      continue;
    }

    nodeCount += 1;
    if (nodeCount > competitionDslLimits.maxNodes) {
      return [
        issue(
          "too_many_nodes",
          `경기방 node는 ${competitionDslLimits.maxNodes}개 이하여야 합니다.`,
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
        pending.push({ node: child, depth: current.depth + 1 });
      }
    }
  }

  return [];
}

function validateSemantics(dsl: CompetitionDslV1): CompetitionDslIssue[] {
  const issues: CompetitionDslIssue[] = [];
  const keyPaths = new Map<string, Array<string | number>>();
  const pending: Array<{
    node: CompetitionDslNodeV1;
    path: Array<string | number>;
  }> = [{ node: dsl.root, path: ["root"] }];

  while (pending.length > 0 && issues.length < competitionDslLimits.maxErrors) {
    const current = pending.pop();
    if (!current) continue;

    const previousPath = keyPaths.get(current.node.key);
    if (previousPath) {
      issues.push(
        issue(
          "duplicate_node_key",
          `node key '${current.node.key}'가 중복되었습니다.`,
          [...current.path, "key"],
        ),
      );
    } else {
      keyPaths.set(current.node.key, current.path);
    }

    for (const [index, child] of current.node.children.entries()) {
      pending.push({
        node: child,
        path: [...current.path, "children", index],
      });
    }
  }

  if (issues.length > 0) {
    return issues.slice(0, competitionDslLimits.maxErrors);
  }

  validateNodeSources(dsl.root, ["root"], issues);
  return issues.slice(0, competitionDslLimits.maxErrors);
}

function validateNodeSources(
  node: CompetitionDslNodeV1,
  path: Array<string | number>,
  issues: CompetitionDslIssue[],
): Set<string> {
  const descendantKeys = new Set<string>();

  for (const [index, child] of node.children.entries()) {
    descendantKeys.add(child.key);
    const nestedKeys = validateNodeSources(
      child,
      [...path, "children", index],
      issues,
    );
    for (const key of nestedKeys) {
      descendantKeys.add(key);
    }
  }

  for (const [index, participant] of node.participants.entries()) {
    const participantPath = [...path, "participants", index];
    if (participant.source.kind === "room_result") {
      if (!descendantKeys.has(participant.source.roomKey)) {
        issues.push(
          issue(
            "invalid_room_result_source",
            "room_result source는 현재 node의 descendant여야 합니다.",
            [...participantPath, "source", "roomKey"],
          ),
        );
      }
      if (
        participant.selector.kind === "rank" &&
        new Set(participant.selector.positions).size !==
          participant.selector.positions.length
      ) {
        issues.push(
          issue("duplicate_rank", "rank positions는 중복될 수 없습니다.", [
            ...participantPath,
            "selector",
            "positions",
          ]),
        );
      }
    } else if (
      participant.selector.kind === "balanced_partition" &&
      participant.selector.partitionIndex >= participant.selector.partitionCount
    ) {
      issues.push(
        issue(
          "invalid_partition",
          "partitionIndex는 partitionCount보다 작아야 합니다.",
          [...participantPath, "selector", "partitionIndex"],
        ),
      );
    }

    if (issues.length >= competitionDslLimits.maxErrors) {
      break;
    }
  }

  return descendantKeys;
}

function compileIr(dsl: CompetitionDslV1) {
  const nodes: CompiledCompetitionDslV1["ir"]["nodes"] = [];

  function visit(
    node: CompetitionDslNodeV1,
    parentKey: string | null,
    depth: number,
  ) {
    for (const child of node.children) {
      visit(child, node.key, depth + 1);
    }
    nodes.push({
      key: node.key,
      name: node.name,
      parentKey,
      depth,
      room: structuredClone(node.room),
      participants: structuredClone(node.participants),
    });
  }

  visit(dsl.root, null, 1);
  return {
    dslVersion: 1 as const,
    name: dsl.name,
    entryLimit: dsl.entryLimit,
    rootKey: dsl.root.key,
    nodes,
  };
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
  path: Array<string | number> = [],
): CompetitionDslIssue {
  return { code, message, path };
}

function failure<T>(issues: CompetitionDslIssue[]): CompetitionDslResult<T> {
  return {
    success: false,
    issues: issues.slice(0, competitionDslLimits.maxErrors),
  };
}
