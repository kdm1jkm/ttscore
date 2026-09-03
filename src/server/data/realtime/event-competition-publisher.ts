import "server-only";

import {
  type EventCompetitionRealtimeEvent,
  type EventCompetitionRealtimeResource,
  eventCompetitionRealtimeBroadcastEventNames,
  eventCompetitionRealtimeTopic,
  parseEventCompetitionRealtimeEvent,
  parseEventCompetitionRealtimeResource,
} from "../../../domain/event/competition-realtime.ts";
import {
  publishSupabaseRealtimeBroadcast,
  type SupabaseBroadcastFetch,
} from "./supabase-broadcast-request.ts";

type RealtimeEnvironment = (name: string) => string;

type RealtimeTimer = {
  clearTimeout: (timer: unknown) => void;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

const defaultRequestTimeoutMs = 1_000;
const defaultTimer: RealtimeTimer = {
  clearTimeout: (timer) =>
    globalThis.clearTimeout(timer as ReturnType<typeof globalThis.setTimeout>),
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
};

export type EventCompetitionRealtimePublishOptions = {
  readonly signal?: AbortSignal;
  readonly topics?: readonly EventCompetitionRealtimeResource[];
};

export type EventCompetitionRealtimePublisher = {
  publish: (
    event: EventCompetitionRealtimeEvent,
    options?: EventCompetitionRealtimePublishOptions,
  ) => Promise<void>;
};

export type SupabaseEventCompetitionRealtimePublisherOptions = {
  clearTimeout?: RealtimeTimer["clearTimeout"];
  fetchImpl?: SupabaseBroadcastFetch;
  getEnvironment?: RealtimeEnvironment;
  requestTimeoutMs?: number;
  setTimeout?: RealtimeTimer["setTimeout"];
};

export class SupabaseEventCompetitionRealtimeBroadcastError extends Error {
  readonly code: "http" | "timeout";
  readonly status?: number;

  constructor({
    code = "http",
    status,
  }: {
    code?: "http" | "timeout";
    status?: number;
  }) {
    super(
      code === "timeout"
        ? "Supabase Event/Competition Realtime Broadcast 전송 시간이 초과되었습니다."
        : status === undefined
          ? "Supabase Event/Competition Realtime Broadcast 전송에 실패했습니다."
          : `Supabase Event/Competition Realtime Broadcast 전송에 실패했습니다. status=${status}`,
    );
    this.name = "SupabaseEventCompetitionRealtimeBroadcastError";
    this.code = code;
    this.status = status;
  }
}

export function createSupabaseEventCompetitionRealtimePublisher(
  options: SupabaseEventCompetitionRealtimePublisherOptions = {},
): EventCompetitionRealtimePublisher {
  const clearTimeout = options.clearTimeout ?? defaultTimer.clearTimeout;
  const fetchImpl = options.fetchImpl ?? fetch;
  const getEnvironment = options.getEnvironment ?? requiredEnvironment;
  const requestTimeoutMs = options.requestTimeoutMs ?? defaultRequestTimeoutMs;
  const setTimeout = options.setTimeout ?? defaultTimer.setTimeout;

  return {
    async publish(event, publishOptions) {
      const callerSignal = publishOptions?.signal;
      if (callerSignal?.aborted) throw callerSignal.reason;

      const parsed = parseEventCompetitionRealtimeEvent(event);
      const topics = new Set([
        eventCompetitionRealtimeTopic(parsed.resource),
        ...(publishOptions?.topics ?? []).map((resource) =>
          eventCompetitionRealtimeTopic(
            parseEventCompetitionRealtimeResource(resource),
          ),
        ),
      ]);
      const supabaseUrl = getEnvironment("NEXT_PUBLIC_SUPABASE_URL");
      const secretKey = getEnvironment("SUPABASE_SECRET_KEY");
      const eventName = eventCompetitionRealtimeBroadcastEventNames.changed;

      const controller = new AbortController();
      const abortFromCaller = () => controller.abort(callerSignal?.reason);
      callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
      let requestTimedOut = false;
      const timeout = setTimeout(() => {
        requestTimedOut = true;
        controller.abort();
      }, requestTimeoutMs);
      try {
        const results = await Promise.allSettled(
          [...topics].map(async (topic) => {
            const response = await publishSupabaseRealtimeBroadcast({
              body: parsed,
              eventName,
              fetchImpl,
              secretKey,
              signal: controller.signal,
              supabaseUrl,
              topic,
            });
            if (!response.ok) {
              throw new SupabaseEventCompetitionRealtimeBroadcastError({
                status: response.status,
              });
            }
          }),
        );
        if (requestTimedOut) {
          throw new SupabaseEventCompetitionRealtimeBroadcastError({
            code: "timeout",
          });
        }
        const firstFailure = results.find(
          (result): result is PromiseRejectedResult =>
            result.status === "rejected",
        );
        if (firstFailure) throw firstFailure.reason;
      } finally {
        clearTimeout(timeout);
        callerSignal?.removeEventListener("abort", abortFromCaller);
      }
    },
  };
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
