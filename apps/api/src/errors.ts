import { isDomainError } from "@ttscore/domain/errors";
import type { ApiError, ErrorCode } from "@ttscore/protocol/errors";

type Issue = NonNullable<ApiError["error"]["issues"]>[number];

export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 500 | 503;

const statusByCode = {
  not_found: 404,
  read_only: 403,
  validation: 400,
  stale_revision: 409,
  rate_limited: 429,
  room_closed: 409,
  participant_setup_closed: 409,
  duplicate_schedule: 409,
  match_not_found: 404,
  member_not_found: 404,
  missing_progress_score: 400,
  invalid_correction: 400,
  member_limit_reached: 409,
  dsl_invalid: 400,
  competition_not_ready: 409,
  competition_advance_conflict: 409,
  conflict: 409,
  unauthorized: 401,
  forbidden: 403,
  internal: 500,
} as const satisfies Record<ErrorCode, ErrorStatus>;

const defaultMessages: Partial<Record<ErrorCode, string>> = {
  not_found: "요청한 항목을 찾을 수 없습니다.",
  read_only: "보기 전용 링크입니다.",
  validation: "요청 내용을 확인해 주세요.",
  stale_revision:
    "다른 곳에서 먼저 변경되었습니다. 새로고침 후 다시 시도해 주세요.",
  rate_limited: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  conflict: "동시에 처리된 변경과 충돌했습니다.",
  unauthorized: "로그인이 필요합니다.",
  forbidden: "허용되지 않은 요청입니다.",
  internal: "요청을 처리하지 못했습니다.",
};

/** HTTP 경계에서 apiErrorSchema 응답으로 바뀌는 오류. */
export class ApiFailure extends Error {
  readonly code: ErrorCode;
  readonly status: ErrorStatus;
  readonly issues?: Issue[];
  /** internal room command CAS 실패 시 현재 revision. */
  readonly revision?: number;

  constructor(
    code: ErrorCode,
    message?: string,
    extra: { issues?: Issue[]; revision?: number; status?: ErrorStatus } = {},
  ) {
    super(message ?? defaultMessages[code] ?? defaultMessages.internal);
    this.name = "ApiFailure";
    this.code = code;
    this.status = extra.status ?? statusByCode[code];
    if (extra.issues) this.issues = extra.issues.slice(0, 20);
    if (extra.revision !== undefined) this.revision = extra.revision;
  }
}

export function notFound(message?: string) {
  return new ApiFailure("not_found", message);
}

export function readOnly(message?: string) {
  return new ApiFailure("read_only", message);
}

export function staleRevision() {
  return new ApiFailure("stale_revision");
}

export function validation(message?: string) {
  return new ApiFailure("validation", message);
}

/** 알려진 오류를 ApiFailure로 정규화한다. 알 수 없는 오류는 internal로 숨긴다. */
export function toApiFailure(error: unknown): ApiFailure {
  if (error instanceof ApiFailure) return error;
  if (isDomainError(error)) return new ApiFailure(error.code, error.message);
  return new ApiFailure("internal");
}

export function apiErrorBody(failure: ApiFailure): ApiError {
  return {
    error: {
      code: failure.code,
      message: failure.message,
      ...(failure.issues ? { issues: failure.issues } : {}),
    },
  };
}
