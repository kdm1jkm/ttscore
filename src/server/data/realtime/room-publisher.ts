import "server-only";

import {
  parseRoomRealtimeLiveEvent,
  type RoomRealtimeLiveEvent,
  roomRealtimeBroadcastEventNames,
} from "../../../domain/room/events.ts";

type RealtimeFetch = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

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
  publish: (event: RoomRealtimeLiveEvent) => Promise<void>;
};

export type SupabaseRoomRealtimePublisherOptions = {
  clearTimeout?: RealtimeTimer["clearTimeout"];
  fetchImpl?: RealtimeFetch;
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
    async publish(event) {
      const parsed = parseRoomRealtimeLiveEvent(event);
      const supabaseUrl = getEnvironment("NEXT_PUBLIC_SUPABASE_URL");
      const secretKey = getEnvironment("SUPABASE_SECRET_KEY");
      const topic = `room:${parsed.roomCode}`;
      const eventName = roomRealtimeBroadcastEventNames[parsed.status];
      const endpoint = new URL(
        `/realtime/v1/api/broadcast/${encodeURIComponent(topic)}/events/${encodeURIComponent(eventName)}`,
        supabaseUrl,
      );
      endpoint.searchParams.set("private", "true");

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${secretKey}`,
            "Content-Type": "application/json",
            apikey: secretKey,
          },
          body: JSON.stringify(parsed),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new SupabaseRealtimeBroadcastError({ status: response.status });
        }
      } catch (error) {
        if (controller.signal.aborted) {
          throw new SupabaseRealtimeBroadcastError({ code: "timeout" });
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
