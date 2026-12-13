import { apiErrorSchema } from "@ttscore/protocol/errors";
import {
  type AdminLoginBody,
  type AdminPasswordChangeBody,
  type AdminResourceKind,
  type AdminSetupCompleteBody,
  type AdminTotpReenrollBody,
  adminDeleteResponseSchema,
  adminEnrollmentSchema,
  adminListResponseSchema,
  adminSessionResponseSchema,
  adminSessionStateSchema,
  adminStatsResponseSchema,
} from "@ttscore/protocol/http/admin";
import type { z } from "zod";
import { ApiClientError } from "./api-client";

/** 관리 API 오류. 로그인 잠금이면 다시 시도할 수 있을 때까지 남은 초를 담는다. */
export class AdminApiError extends ApiClientError {
  readonly retryAfterSeconds: number | null;
  constructor(error: ApiClientError, retryAfterSeconds: number | null) {
    super(error.status, error.code, error.message, error.issues);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isUnauthorized(error: unknown) {
  return error instanceof ApiClientError && error.status === 401;
}

async function request<T>(
  path: string,
  method: string,
  schema: z.ZodType<T> | null,
  options: { body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, {
    method,
    signal: options.signal,
    credentials: "same-origin",
    cache: "no-store",
    headers:
      options.body === undefined
        ? undefined
        : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!response.ok) {
    const json: unknown = await response.json().catch(() => null);
    const parsed = apiErrorSchema.safeParse(json);
    const error = parsed.success
      ? new ApiClientError(
          response.status,
          parsed.data.error.code,
          parsed.data.error.message,
        )
      : new ApiClientError(
          response.status,
          "internal",
          "요청을 처리하지 못했습니다.",
        );
    const retryAfter = Number(response.headers.get("retry-after"));
    throw new AdminApiError(
      error,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    );
  }
  if (!schema) return undefined as T;
  return schema.parse(await response.json());
}

export function getAdminSession(signal?: AbortSignal) {
  return request("session", "GET", adminSessionStateSchema, { signal });
}

export function startAdminSetup(token: string) {
  return request("setup/start", "POST", adminEnrollmentSchema, {
    body: { token },
  });
}

export function completeAdminSetup(body: AdminSetupCompleteBody) {
  return request("setup/complete", "POST", adminSessionResponseSchema, {
    body,
  });
}

export function loginAdmin(body: AdminLoginBody) {
  return request("session", "POST", adminSessionResponseSchema, { body });
}

export function changeAdminPassword(body: AdminPasswordChangeBody) {
  return request("credentials/password", "POST", adminSessionResponseSchema, {
    body,
  });
}

export function startTotpReenroll() {
  return request("credentials/totp/start", "POST", adminEnrollmentSchema);
}

export function completeTotpReenroll(body: AdminTotpReenrollBody) {
  return request("credentials/totp/complete", "POST", null, { body });
}

export function logoutAdmin() {
  return request("session", "DELETE", null);
}

export type AdminListParams = {
  q?: string;
  from?: string;
  to?: string;
  cursor?: string;
};

export function listAdminResources(
  kind: AdminResourceKind,
  params: AdminListParams,
  signal?: AbortSignal,
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return request(
    `resources/${kind}${query ? `?${query}` : ""}`,
    "GET",
    adminListResponseSchema,
    { signal },
  );
}

export function deleteAdminResource(kind: AdminResourceKind, id: string) {
  return request(
    `resources/${kind}/${encodeURIComponent(id)}`,
    "DELETE",
    adminDeleteResponseSchema,
  );
}

export function getAdminStats(signal?: AbortSignal) {
  return request("stats", "GET", adminStatsResponseSchema, { signal });
}
