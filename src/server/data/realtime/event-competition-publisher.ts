import "server-only";

import {
  type EventCompetitionRealtimeEvent,
  eventCompetitionRealtimeBroadcastEventNames,
  eventCompetitionRealtimeTopic,
  parseEventCompetitionRealtimeEvent,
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

export type EventCompetitionRealtimePublisher = {
  publish: (event: EventCompetitionRealtimeEvent) => Promise<void>;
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
    async publish(event) {
      const parsed = parseEventCompetitionRealtimeEvent(event);
      const supabaseUrl = getEnvironment("NEXT_PUBLIC_SUPABASE_URL");
      const secretKey = getEnvironment("SUPABASE_SECRET_KEY");
      const topic = eventCompetitionRealtimeTopic(parsed.resource);
      const eventName = eventCompetitionRealtimeBroadcastEventNames.changed;

      const controller = new AbortController();
      let requestTimedOut = false;
      const timeout = setTimeout(() => {
        requestTimedOut = true;
        controller.abort();
      }, requestTimeoutMs);
      try {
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
      } catch (error) {
        if (requestTimedOut) {
          throw new SupabaseEventCompetitionRealtimeBroadcastError({
            code: "timeout",
          });
        }
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
