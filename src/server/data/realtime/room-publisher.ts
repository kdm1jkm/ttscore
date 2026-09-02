import "server-only";

import {
  parseRoomRealtimeLiveEvent,
  type RoomRealtimeLiveEvent,
  roomRealtimeBroadcastEventNames,
} from "../../../domain/room/events.ts";
import {
  publishSupabaseRealtimeBroadcast,
  type SupabaseBroadcastFetch,
} from "./supabase-broadcast-request.ts";

type RealtimeEnvironment = (name: string) => string;

type RealtimeTimer = {
  clearTimeout: (timer: unknown) => void;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

const defaultRequestTimeoutMs = 5_000;
const defaultTimer: RealtimeTimer = {
  clearTimeout: (timer) =>
    globalThis.clearTimeout(timer as ReturnType<typeof globalThis.setTimeout>),
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
};

export type RoomRealtimePublisher = {
  publish: (
    event: RoomRealtimeLiveEvent,
    options?: { readonly signal?: AbortSignal },
  ) => Promise<void>;
};

export type SupabaseRoomRealtimePublisherOptions = {
  clearTimeout?: RealtimeTimer["clearTimeout"];
  fetchImpl?: SupabaseBroadcastFetch;
  getEnvironment?: RealtimeEnvironment;
  requestTimeoutMs?: number;
  setTimeout?: RealtimeTimer["setTimeout"];
};

export class SupabaseRealtimeBroadcastError extends Error {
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
        ? "Supabase Realtime Broadcast 전송 시간이 초과되었습니다."
        : status === undefined
          ? "Supabase Realtime Broadcast 전송에 실패했습니다."
          : `Supabase Realtime Broadcast 전송에 실패했습니다. status=${status}`,
    );
    this.name = "SupabaseRealtimeBroadcastError";
    this.code = code;
    this.status = status;
  }
}

export function createSupabaseRoomRealtimePublisher(
  options: SupabaseRoomRealtimePublisherOptions = {},
): RoomRealtimePublisher {
  const fetchImpl = options.fetchImpl ?? fetch;
  const getEnvironment = options.getEnvironment ?? requiredEnvironment;
  const clearTimeout = options.clearTimeout ?? defaultTimer.clearTimeout;
  const requestTimeoutMs = options.requestTimeoutMs ?? defaultRequestTimeoutMs;
  const setTimeout = options.setTimeout ?? defaultTimer.setTimeout;

  return {
    async publish(event, publishOptions) {
      const parsed = parseRoomRealtimeLiveEvent(event);
      const supabaseUrl = getEnvironment("NEXT_PUBLIC_SUPABASE_URL");
      const secretKey = getEnvironment("SUPABASE_SECRET_KEY");
      const topic = `room:${parsed.roomCode}`;
      const eventName = roomRealtimeBroadcastEventNames[parsed.status];

      const controller = new AbortController();
      const callerSignal = publishOptions?.signal;
      const abortFromCaller = () => controller.abort(callerSignal?.reason);
      if (callerSignal?.aborted) {
        abortFromCaller();
      } else {
        callerSignal?.addEventListener("abort", abortFromCaller, {
          once: true,
        });
      }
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
          throw new SupabaseRealtimeBroadcastError({ status: response.status });
        }
      } catch (error) {
        if (requestTimedOut) {
          throw new SupabaseRealtimeBroadcastError({ code: "timeout" });
        }
        throw error;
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
