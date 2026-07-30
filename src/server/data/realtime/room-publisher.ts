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

export type RoomRealtimePublisher = {
  publish: (event: RoomRealtimeLiveEvent) => Promise<void>;
};

export type SupabaseRoomRealtimePublisherOptions = {
  fetchImpl?: RealtimeFetch;
  getEnvironment?: RealtimeEnvironment;
};

export class SupabaseRealtimeBroadcastError extends Error {
  readonly code: "http";
  readonly status?: number;

  constructor({ status }: { status?: number }) {
    super(
      status === undefined
        ? "Supabase Realtime Broadcast 전송에 실패했습니다."
        : `Supabase Realtime Broadcast 전송에 실패했습니다. status=${status}`,
    );
    this.name = "SupabaseRealtimeBroadcastError";
    this.code = "http";
    this.status = status;
  }
}

export function createSupabaseRoomRealtimePublisher(
  options: SupabaseRoomRealtimePublisherOptions = {},
): RoomRealtimePublisher {
  const fetchImpl = options.fetchImpl ?? fetch;
  const getEnvironment = options.getEnvironment ?? requiredEnvironment;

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

      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
          apikey: secretKey,
        },
        body: JSON.stringify(parsed),
      });

      if (!response.ok) {
        throw new SupabaseRealtimeBroadcastError({ status: response.status });
      }
    },
  };
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
