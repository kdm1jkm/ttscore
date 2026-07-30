import {
  type CompetitionDslIssue,
  competitionDslLimits,
} from "../../../domain/competition/dsl/types.ts";
import {
  type CompetitionEntry,
  competitionEntrySchema,
} from "../../../domain/competition/types.ts";
import { createUuidV7String } from "../../../server/ids.ts";
import {
  readExpectedRevision,
  readResourceCode,
  readResourceName,
} from "../event/form.ts";
import {
  isStaleRevisionConflict,
  type StaleRevisionConflictKind,
  staleRevisionConflictState,
} from "../shared/revision-conflict-state.ts";

export type CompetitionFormState = {
  message: string;
  conflict?: StaleRevisionConflictKind;
  issues?: CompetitionDslIssue[];
  revision?: number;
  status?: "draft" | "compiled";
  started?: boolean;
};

export { readExpectedRevision, readResourceCode, readResourceName };

export function readDslText(formData: FormData) {
  const value = formData.get("dsl");
  if (typeof value !== "string") return null;
  if (
    new TextEncoder().encode(value).byteLength > competitionDslLimits.maxBytes
  ) {
    return null;
  }
  return value;
}

export function readEntryLines(formData: FormData): CompetitionEntry[] | null {
  const value = formData.get("entries");
  if (typeof value !== "string") return null;
  const names = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (
    names.length > 512 ||
    names.some((name) => name.length < 2 || name.length > 40)
  ) {
    return null;
  }
  const entries = names.map((displayName) => ({
    id: createUuidV7String(),
    displayName,
    skillLevel: 10,
  }));
  const parsed = competitionEntrySchema.array().max(512).safeParse(entries);
  return parsed.success ? parsed.data : null;
}

export function toIssueState(
  error: unknown,
  message = "대회 변경을 저장하지 못했습니다. 입력과 공유 링크를 확인해 주세요.",
): CompetitionFormState {
  if (isStaleRevisionConflict(error)) {
    return staleRevisionConflictState();
  }
  if (
    error &&
    typeof error === "object" &&
    "issues" in error &&
    Array.isArray(error.issues)
  ) {
    return {
      message: "DSL을 확인해 주세요.",
      issues: error.issues as CompetitionDslIssue[],
    };
  }
  return { message };
}
