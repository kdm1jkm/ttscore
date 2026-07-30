import type { z } from "zod";
import { competitionDslDraftV1Schema } from "./schema.ts";
import type {
  CompetitionDslDraftV1,
  CompetitionDslIssue,
  CompetitionDslResult,
} from "./types.ts";
import { competitionDslLimits } from "./types.ts";

const textEncoder = new TextEncoder();

type NodePath = Array<string | number>;

export function parseCompetitionDslDraft(
  text: string,
): CompetitionDslResult<CompetitionDslDraftV1> {
  const parsed = parseCompetitionDslSource(text);
  if (!parsed.success) {
    return parsed;
  }

  const draft = competitionDslDraftV1Schema.safeParse(parsed.data);
  return draft.success
    ? { success: true, data: draft.data }
    : failure(zodIssues(draft.error.issues));
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortJsonValue(value));
}

export function parseCompetitionDslSource(
  text: string,
): CompetitionDslResult<unknown> {
  const parsed = parseJsonWithinBudget(text);
  if (!parsed.success) return parsed;
  const budgetIssues = validateTreeBudget(parsed.data);
  return budgetIssues.length > 0 ? failure(budgetIssues) : parsed;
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

export function zodIssues(issues: z.core.$ZodIssue[]): CompetitionDslIssue[] {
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

export function issue(
  code: string,
  message: string,
  path: NodePath = [],
): CompetitionDslIssue {
  return { code, message, path };
}

export function failure<T>(
  issues: CompetitionDslIssue[],
): CompetitionDslResult<T> {
  return {
    success: false,
    issues: issues.slice(0, competitionDslLimits.maxErrors),
  };
}
