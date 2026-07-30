import { CompetitionRevisionConflictError } from "../../../server/competition/document-store.ts";
import { EventRevisionConflictError } from "../../../server/event/document-store.ts";

export const staleRevisionConflictKind = "stale-revision" as const;

export const staleRevisionConflictMessage =
  "다른 변경이 먼저 저장되어 현재 화면이 오래되었습니다. 최신 상태로 새로고침한 뒤 다시 시도해 주세요.";

export type StaleRevisionConflictKind = typeof staleRevisionConflictKind;

export type StaleRevisionConflictState = {
  message: typeof staleRevisionConflictMessage;
  conflict: StaleRevisionConflictKind;
};

export function isStaleRevisionConflict(error: unknown) {
  return (
    error instanceof EventRevisionConflictError ||
    error instanceof CompetitionRevisionConflictError
  );
}

export function staleRevisionConflictState(): StaleRevisionConflictState {
  return {
    message: staleRevisionConflictMessage,
    conflict: staleRevisionConflictKind,
  };
}
