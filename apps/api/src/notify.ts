import type { InternalNotifyBody } from "@ttscore/protocol/http/internal";

/** 행사·대회 채널 무효화 알림. 실패해도 HTTP 요청을 실패시키지 않는다. */
export type Notifier = {
  publish(body: InternalNotifyBody): void;
};

export const noopNotifier: Notifier = { publish() {} };

export const defaultRetryDelaysMs = [100, 400, 1600] as const;

export type HttpNotifierOptions = {
  realtimeInternalUrl: string;
  internalToken: string;
  fetch?: typeof fetch;
  retryDelaysMs?: readonly number[];
  timeoutMs?: number;
  onFailure?: (error: unknown, body: InternalNotifyBody) => void;
};

/**
 * `POST ${REALTIME_INTERNAL_URL}/internal/notify`로 fire-and-forget 전송한다.
 * 실패하면 100/400/1600ms 뒤 최대 3번 다시 시도한다.
 */
export function createHttpNotifier(options: HttpNotifierOptions): Notifier & {
  /** 진행 중인 전송이 모두 끝날 때까지 기다린다(테스트·종료용). */
  drain(): Promise<void>;
} {
  const fetchImpl = options.fetch ?? fetch;
  const delays = options.retryDelaysMs ?? defaultRetryDelaysMs;
  const url = `${options.realtimeInternalUrl.replace(/\/+$/, "")}/internal/notify`;
  const inFlight = new Set<Promise<void>>();

  async function send(body: InternalNotifyBody) {
    let lastError: unknown;
    for (let attempt = 0; attempt <= delays.length; attempt += 1) {
      if (attempt > 0) await sleep(delays[attempt - 1]);
      try {
        const response = await fetchImpl(url, {
          method: "POST",
          headers: {
            authorization: `Bearer ${options.internalToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(options.timeoutMs ?? 2000),
        });
        if (response.ok) return;
        lastError = new Error(`notify failed with HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
      }
    }
    if (options.onFailure) options.onFailure(lastError, body);
    else {
      console.warn("realtime notify 전송 실패", {
        resource: body.resource.kind,
        mutation: body.mutation,
      });
    }
  }

  return {
    publish(body) {
      const task = send(body).catch(() => {});
      inFlight.add(task);
      void task.finally(() => inFlight.delete(task));
    },
    async drain() {
      await Promise.all([...inFlight]);
    },
  };
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
