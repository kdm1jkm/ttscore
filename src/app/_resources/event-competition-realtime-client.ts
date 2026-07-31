import {
  type EventCompetitionRealtimeDiagnostic,
  type EventCompetitionRealtimeEvent,
  type EventCompetitionRealtimeResource,
  eventCompetitionRealtimeBroadcastEventNames,
  eventCompetitionRealtimeEventSchema,
  eventCompetitionRealtimeRetryPolicy,
  eventCompetitionRealtimeRetrySchedule,
  eventCompetitionRealtimeTopic,
  isEventCompetitionSubscribeFailure,
} from "../../domain/event/competition-realtime.ts";
import { getSupabaseBrowser } from "../_client/supabase-browser.ts";

type RealtimeChannel = {
  on: (
    type: "broadcast",
    filter: { event: string },
    callback: (message: { payload: unknown }) => void,
  ) => RealtimeChannel;
  subscribe: (
    callback: (status: string, error?: Error) => void,
  ) => RealtimeChannel;
};

type EventCompetitionRealtimeClient = {
  auth: {
    getSession: () => Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
    signInAnonymously: () => Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
  };
  channel: (
    topic: string,
    options: {
      config: {
        broadcast: { self: true };
        private: true;
      };
    },
  ) => RealtimeChannel;
  realtime: {
    setAuth: (token: string) => Promise<void>;
  };
  removeChannel: (channel: RealtimeChannel) => Promise<unknown>;
};

export type EventCompetitionRealtimeHandlers = {
  onDiagnostic?: (diagnostic: EventCompetitionRealtimeDiagnostic) => void;
  onEvent: (event: EventCompetitionRealtimeEvent) => void;
  onSubscribed?: () => void;
};

export type EventCompetitionRealtimePort = {
  subscribe: (
    resource: EventCompetitionRealtimeResource,
    handlers: EventCompetitionRealtimeHandlers,
  ) => () => void;
};

type RealtimeLifecycle = {
  clearTimeout: (timer: unknown) => void;
  now: () => number;
  random: () => number;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

const defaultLifecycle: RealtimeLifecycle = {
  clearTimeout: (timer) =>
    globalThis.clearTimeout(timer as ReturnType<typeof globalThis.setTimeout>),
  now: () => Date.now(),
  random: () => Math.random(),
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
};

export function createSupabaseEventCompetitionRealtime(
  getClient: () => EventCompetitionRealtimeClient,
  lifecycle: RealtimeLifecycle = defaultLifecycle,
): EventCompetitionRealtimePort {
  return {
    subscribe(resource, { onDiagnostic, onEvent, onSubscribed }) {
      let disposed = false;
      let generation = 0;
      let attempt = 0;
      let retryStartedAt: number | undefined;
      let retryTimer: unknown;
      let exhaustionTimer: unknown;
      let active:
        | {
            channel: RealtimeChannel;
            client: EventCompetitionRealtimeClient;
            generation: number;
          }
        | undefined;

      void connect();

      return () => {
        if (disposed) return;
        disposed = true;
        generation += 1;
        clearRetryTimer();
        clearExhaustionTimer();
        removeActiveChannel();
      };

      async function connect() {
        if (disposed) return;
        const ownedGeneration = generation + 1;
        generation = ownedGeneration;
        let client: EventCompetitionRealtimeClient;
        try {
          client = getClient();
        } catch {
          fail(ownedGeneration, { code: "auth-session" });
          return;
        }

        let session: Awaited<ReturnType<typeof ensureSession>>;
        try {
          session = await ensureSession(client);
        } catch {
          fail(ownedGeneration, { code: "auth-session" });
          return;
        }
        if (!isCurrent(ownedGeneration)) return;
        if (!session.ok) {
          fail(ownedGeneration, { code: session.code });
          return;
        }

        try {
          await client.realtime.setAuth(session.accessToken);
        } catch {
          fail(ownedGeneration, { code: "realtime-auth" });
          return;
        }
        if (!isCurrent(ownedGeneration)) return;

        try {
          const channel = client.channel(
            eventCompetitionRealtimeTopic(resource),
            {
              config: {
                broadcast: { self: true },
                private: true,
              },
            },
          );
          active = { channel, client, generation: ownedGeneration };
          channel
            .on(
              "broadcast",
              { event: eventCompetitionRealtimeBroadcastEventNames.changed },
              ({ payload }) => {
                if (!isCurrent(ownedGeneration)) return;
                receiveEvent(payload, resource, onEvent, reportDiagnostic);
              },
            )
            .subscribe((status) => {
              if (!isCurrent(ownedGeneration)) return;
              if (status === "SUBSCRIBED") {
                markConnected();
                onSubscribed?.();
                return;
              }
              if (isEventCompetitionSubscribeFailure(status)) {
                fail(ownedGeneration, { code: "subscribe", status });
              }
            });
        } catch {
          fail(ownedGeneration, { code: "subscribe" });
        }
      }

      function fail(
        ownedGeneration: number,
        diagnostic: EventCompetitionRealtimeDiagnostic,
      ) {
        if (!isCurrent(ownedGeneration)) return;
        reportDiagnostic(diagnostic);
        generation += 1;
        removeActiveChannel(ownedGeneration);
        scheduleRetry();
      }

      function scheduleRetry() {
        if (disposed) return;
        if (retryStartedAt === undefined) {
          retryStartedAt = lifecycle.now();
          clearExhaustionTimer();
          exhaustionTimer = lifecycle.setTimeout(
            exhaust,
            eventCompetitionRealtimeRetryPolicy.windowMs,
          );
        }
        const schedule = eventCompetitionRealtimeRetrySchedule({
          attempt,
          now: lifecycle.now(),
          random: lifecycle.random(),
          startedAt: retryStartedAt,
        });
        if (schedule.exhausted) {
          exhaust();
          return;
        }

        clearRetryTimer();
        attempt += 1;
        retryTimer = lifecycle.setTimeout(() => {
          retryTimer = undefined;
          void connect();
        }, schedule.delayMs);
      }

      function markConnected() {
        attempt = 0;
        retryStartedAt = undefined;
        clearRetryTimer();
        clearExhaustionTimer();
      }

      function exhaust() {
        if (disposed || retryStartedAt === undefined) return;
        generation += 1;
        clearRetryTimer();
        clearExhaustionTimer();
        removeActiveChannel();
      }

      function removeActiveChannel(expectedGeneration?: number) {
        const owned = active;
        if (
          !owned ||
          (expectedGeneration !== undefined &&
            owned.generation !== expectedGeneration)
        ) {
          return;
        }
        active = undefined;
        void owned.client.removeChannel(owned.channel).catch(() => undefined);
      }

      function clearRetryTimer() {
        if (retryTimer === undefined) return;
        lifecycle.clearTimeout(retryTimer);
        retryTimer = undefined;
      }

      function clearExhaustionTimer() {
        if (exhaustionTimer === undefined) return;
        lifecycle.clearTimeout(exhaustionTimer);
        exhaustionTimer = undefined;
      }

      function isCurrent(ownedGeneration: number) {
        return !disposed && generation === ownedGeneration;
      }

      function reportDiagnostic(
        diagnostic: EventCompetitionRealtimeDiagnostic,
      ) {
        if (!disposed) onDiagnostic?.(diagnostic);
      }
    },
  };
}

function receiveEvent(
  payload: unknown,
  resource: EventCompetitionRealtimeResource,
  onEvent: (event: EventCompetitionRealtimeEvent) => void,
  onDiagnostic: (diagnostic: EventCompetitionRealtimeDiagnostic) => void,
) {
  const parsed = eventCompetitionRealtimeEventSchema.safeParse(payload);
  if (!parsed.success) {
    onDiagnostic({ code: "payload" });
    return;
  }
  if (
    parsed.data.resource.kind === resource.kind &&
    parsed.data.resource.code === resource.code
  ) {
    onEvent(parsed.data);
  }
}

async function ensureSession(client: EventCompetitionRealtimeClient) {
  const existing = await client.auth.getSession();
  if (existing.data.session) {
    return {
      accessToken: existing.data.session.access_token,
      ok: true,
    } as const;
  }
  if (existing.error) return { code: "auth-session", ok: false } as const;

  const anonymous = await client.auth.signInAnonymously();
  const accessToken = anonymous.data.session?.access_token;
  return anonymous.error || !accessToken
    ? ({ code: "auth-anonymous", ok: false } as const)
    : ({ accessToken, ok: true } as const);
}

export const supabaseEventCompetitionRealtime =
  createSupabaseEventCompetitionRealtime(
    () => getSupabaseBrowser() as unknown as EventCompetitionRealtimeClient,
  );
