import "server-only";

import {
  type EventCompetitionRealtimeEvent,
  eventCompetitionRealtimeBroadcastEventNames,
  eventCompetitionRealtimeTopic,
  parseEventCompetitionRealtimeEvent,
} from "../../../domain/event/competition-realtime.ts";

type RealtimeFetch = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

type RealtimeEnvironment = (name: string) => string;

export type EventCompetitionRealtimePublisher = {
  publish: (event: EventCompetitionRealtimeEvent) => Promise<void>;
};

export type SupabaseEventCompetitionRealtimePublisherOptions = {
  fetchImpl?: RealtimeFetch;
  getEnvironment?: RealtimeEnvironment;
};

export class SupabaseEventCompetitionRealtimeBroadcastError extends Error {
  readonly code: "http";
  readonly status?: number;

  constructor({ status }: { status?: number }) {
    super(
      status === undefined
        ? "Supabase Event/Competition Realtime Broadcast 전송에 실패했습니다."
        : `Supabase Event/Competition Realtime Broadcast 전송에 실패했습니다. status=${status}`,
    );
    this.name = "SupabaseEventCompetitionRealtimeBroadcastError";
    this.code = "http";
    this.status = status;
  }
}

export function createSupabaseEventCompetitionRealtimePublisher(
  options: SupabaseEventCompetitionRealtimePublisherOptions = {},
): EventCompetitionRealtimePublisher {
  const fetchImpl = options.fetchImpl ?? fetch;
  const getEnvironment = options.getEnvironment ?? requiredEnvironment;

  return {
    async publish(event) {
      const parsed = parseEventCompetitionRealtimeEvent(event);
      const supabaseUrl = getEnvironment("NEXT_PUBLIC_SUPABASE_URL");
      const secretKey = getEnvironment("SUPABASE_SECRET_KEY");
      const topic = eventCompetitionRealtimeTopic(parsed.resource);
      const eventName = eventCompetitionRealtimeBroadcastEventNames.changed;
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
        throw new SupabaseEventCompetitionRealtimeBroadcastError({
          status: response.status,
        });
      }
    },
  };
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} 환경 변수가 설정되지 않았습니다.`);
  return value;
}
