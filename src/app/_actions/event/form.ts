import { resourceNameInput } from "../../../domain/resource/ownership.ts";
import type { StaleRevisionConflictKind } from "../shared/revision-conflict-state.ts";

export type ResourceFormState = {
  message: string;
  revision?: number;
  conflict?: StaleRevisionConflictKind;
};

export function readResourceName(formData: FormData) {
  const result = resourceNameInput(formData.get("name"));
  return result.ok ? result.name : null;
}

export function readResourceCode(formData: FormData) {
  const value = formData.get("code");
  return typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value)
    ? value
    : null;
}

export function readExpectedRevision(formData: FormData) {
  const value = Number(formData.get("expectedRevision"));
  return Number.isInteger(value) && value >= 1 ? value : null;
}
