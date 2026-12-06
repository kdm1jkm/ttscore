import type { InternalApiType } from "@ttscore/api/app-type";
import { type ErrorCode, errorCodeSchema } from "@ttscore/protocol/errors";
import {
  accessResolveResponseSchema,
  type InternalLiveFlushBody,
  type InternalRoomCommandBody,
  type InternalRoomCommandResponse,
  type InternalRoomStateResponse,
  internalRoomCommandResponseSchema,
  internalRoomStateResponseSchema,
} from "@ttscore/protocol/http/internal";
import { hc } from "hono/client";
import type { z } from "zod";

export type AccessResolution = z.infer<typeof accessResolveResponseSchema>;

/**
 * L1 호출 결과. actor는 실패 종류에 따라 다시 hydrate(conflict), 거절(rejected),
 * 같은 commandId로 재시도(transient)한다.
 */
export type ApiResult<T> =
  | { ok: true; value: T }
  | { ok: false; kind: "conflict"; revision: number; message: string }
  | {
      ok: false;
      kind: "rejected";
      status: number;
      code: ErrorCode;
      message: string;
    }
  | { ok: false; kind: "transient"; status?: number; message: string };

export type ApiFailureResult = Exclude<ApiResult<unknown>, { ok: true }>;

export type LiveFlushResult = {
  applied: boolean;
  liveEpoch: string | null;
  liveVersion: number;
};

export type ApiClient = {
  resolveAccess(code: string): Promise<ApiResult<AccessResolution>>;
  getRoomState(roomId: string): Promise<ApiResult<InternalRoomStateResponse>>;
  executeRoomCommand(
    roomId: string,
    body: InternalRoomCommandBody,
  ): Promise<ApiResult<InternalRoomCommandResponse>>;
  flushLive(
    roomId: string,
    body: InternalLiveFlushBody,
  ): Promise<ApiResult<LiveFlushResult>>;
};

export type ApiClientOptions = {
  timeoutMs?: number;
  accessCacheTtlMs?: number;
  accessCacheMax?: number;
  now?: () => number;
};

const tenMinutesMs = 10 * 60 * 1000;

/** 내부 API(Hono RPC) 클라이언트. 접근 코드는 바뀌지 않으므로 해석 결과를 LRU로 캐시한다. */
export function createApiClient(
  baseUrl: string,
  internalToken: string,
  customFetch?: typeof fetch,
  options: ApiClientOptions = {},
): ApiClient {
  const client = hc<InternalApiType>(baseUrl.replace(/\/+$/, ""), {
    headers: { Authorization: `Bearer ${internalToken}` },
    ...(customFetch ? { fetch: customFetch } : {}),
  });
  const timeoutMs = options.timeoutMs ?? 5000;
  const now = options.now ?? Date.now;
  const cacheTtlMs = options.accessCacheTtlMs ?? tenMinutesMs;
  const cacheMax = options.accessCacheMax ?? 1000;
  const accessCache = new Map<
    string,
    { value: AccessResolution; expiresAt: number }
  >();

  const init = () => ({ init: { signal: AbortSignal.timeout(timeoutMs) } });

  async function call<T>(
    request: () => Promise<HttpLikeResponse>,
    parse: (value: unknown) => T,
  ): Promise<ApiResult<T>> {
    let response: HttpLikeResponse;
    try {
      response = await request();
    } catch (error) {
      return {
        ok: false,
        kind: "transient",
        message: error instanceof Error ? error.message : String(error),
      };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    if (response.ok) {
      try {
        return { ok: true, value: parse(body) };
      } catch (error) {
        return {
          ok: false,
          kind: "transient",
          status: response.status,
          message: `invalid response: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }
    return classifyFailure(response.status, body);
  }

  return {
    async resolveAccess(code) {
      const cached = accessCache.get(code);
      if (cached && cached.expiresAt > now()) {
        accessCache.delete(code);
        accessCache.set(code, cached);
        return { ok: true, value: cached.value };
      }
      if (cached) accessCache.delete(code);
      const result = await call(
        () => client.internal.access.resolve.$post({ json: { code } }, init()),
        (value) => accessResolveResponseSchema.parse(value),
      );
      if (result.ok) {
        accessCache.set(code, {
          value: result.value,
          expiresAt: now() + cacheTtlMs,
        });
        while (accessCache.size > cacheMax) {
          const oldest = accessCache.keys().next().value;
          if (oldest === undefined) break;
          accessCache.delete(oldest);
        }
      }
      return result;
    },
    getRoomState(roomId) {
      return call(
        () =>
          client.internal.rooms[":roomId"].state.$get(
            { param: { roomId } },
            init(),
          ),
        (value) => internalRoomStateResponseSchema.parse(value),
      );
    },
    executeRoomCommand(roomId, body) {
      return call(
        () =>
          client.internal.rooms[":roomId"].commands.$post(
            { param: { roomId }, json: body },
            init(),
          ),
        (value) => internalRoomCommandResponseSchema.parse(value),
      );
    },
    flushLive(roomId, body) {
      return call(
        () =>
          client.internal.rooms[":roomId"].live.$put(
            { param: { roomId }, json: body },
            init(),
          ),
        (value) => value as LiveFlushResult,
      );
    },
  };
}

type HttpLikeResponse = {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
};

function classifyFailure(status: number, body: unknown): ApiFailureResult {
  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const error =
    record.error && typeof record.error === "object"
      ? (record.error as Record<string, unknown>)
      : {};
  const message =
    typeof error.message === "string" ? error.message : `HTTP ${status}`;
  if (status === 409 && typeof record.revision === "number") {
    return { ok: false, kind: "conflict", revision: record.revision, message };
  }
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
    const code = errorCodeSchema.safeParse(error.code);
    return {
      ok: false,
      kind: "rejected",
      status,
      code: code.success ? code.data : "internal",
      message,
    };
  }
  return { ok: false, kind: "transient", status, message };
}
