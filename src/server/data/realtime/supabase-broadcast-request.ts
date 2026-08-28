import "server-only";

export type SupabaseBroadcastFetch = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

type SupabaseRealtimeBroadcastRequest = {
  readonly body: unknown;
  readonly eventName: string;
  readonly fetchImpl: SupabaseBroadcastFetch;
  readonly secretKey: string;
  readonly signal?: AbortSignal;
  readonly supabaseUrl: string;
  readonly topic: string;
};

export function publishSupabaseRealtimeBroadcast(
  input: SupabaseRealtimeBroadcastRequest,
): Promise<Response> {
  const endpoint = new URL(
    `/realtime/v1/api/broadcast/${encodeURIComponent(input.topic)}/events/${encodeURIComponent(input.eventName)}`,
    input.supabaseUrl,
  );
  endpoint.searchParams.set("private", "true");

  const request: RequestInit = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.secretKey}`,
      "Content-Type": "application/json",
      apikey: input.secretKey,
    },
    body: JSON.stringify(input.body),
  };
  if (input.signal) request.signal = input.signal;

  return input.fetchImpl(endpoint, request);
}
