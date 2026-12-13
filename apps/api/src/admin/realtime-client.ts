import type { AdminRealtimeSnapshot } from "@ttscore/protocol/http/admin";
import {
  internalEvictResponseSchema,
  internalStatsResponseSchema,
} from "@ttscore/protocol/http/internal";

/** 관리 패널이 실시간 서버에 묻는 두 가지. 실패해도 예외를 던지지 않는다. */
export type RealtimeAdminClient = {
  /** 방의 실시간 접속을 모두 끊는다. 성공하면 true. */
  evictRoom(roomId: string): Promise<boolean>;
  /** 실시간 현황. 가져오지 못하면 null. */
  stats(): Promise<AdminRealtimeSnapshot | null>;
};

/** REALTIME_INTERNAL_URL·INTERNAL_TOKEN이 없을 때 쓴다. */
export const unavailableRealtimeAdmin: RealtimeAdminClient = {
  async evictRoom() {
    return false;
  },
  async stats() {
    return null;
  },
};

export type HttpRealtimeAdminOptions = {
  realtimeInternalUrl: string;
  internalToken: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  retryDelaysMs?: readonly number[];
};

export function createHttpRealtimeAdmin(
  options: HttpRealtimeAdminOptions,
): RealtimeAdminClient {
  const fetchImpl = options.fetch ?? fetch;
  const base = options.realtimeInternalUrl.replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? 2000;
  const retryDelaysMs = options.retryDelaysMs ?? [100, 400];

  async function call(path: string, method: "GET" | "POST") {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: { authorization: `Bearer ${options.internalToken}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok)
      throw new Error(`realtime ${path} HTTP ${response.status}`);
    return (await response.json()) as unknown;
  }

  return {
    async evictRoom(roomId) {
      for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
        if (attempt > 0) await sleep(retryDelaysMs[attempt - 1]);
        try {
          internalEvictResponseSchema.parse(
            await call(
              `/internal/rooms/${encodeURIComponent(roomId)}/evict`,
              "POST",
            ),
          );
          return true;
        } catch (error) {
          if (attempt === retryDelaysMs.length) {
            console.warn("실시간 접속 종료 요청 실패", {
              roomId,
              error: String(error),
            });
          }
        }
      }
      return false;
    },
    async stats() {
      try {
        return internalStatsResponseSchema.parse(
          await call("/internal/stats", "GET"),
        );
      } catch (error) {
        console.warn("실시간 현황 조회 실패", { error: String(error) });
        return null;
      }
    },
  };
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
