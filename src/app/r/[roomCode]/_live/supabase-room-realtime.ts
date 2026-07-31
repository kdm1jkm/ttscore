import {
  roomRealtimeBroadcastEventNames,
  roomRealtimeLiveEventSchema,
} from "../../../../domain/room/events.ts";
import { getSupabaseBrowser } from "../../../_client/supabase-browser.ts";
import type {
  RoomRealtimeDiagnostic,
  RoomRealtimePort,
} from "./room-realtime-port";
import {
  type RoomRealtimeConnectionState,
  roomRealtimeRetrySchedule,
  roomSyncPolicy,
} from "./room-sync-policy.ts";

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

type RoomRealtimeClient = {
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

type RoomRealtimeLifecycleDependencies = {
  clearTimeout: (timer: unknown) => void;
  now: () => number;
  random: () => number;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

const defaultLifecycleDependencies: RoomRealtimeLifecycleDependencies = {
  clearTimeout: (timer) =>
    globalThis.clearTimeout(timer as ReturnType<typeof globalThis.setTimeout>),
  now: Date.now,
  random: Math.random,
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
};

export function createSupabaseRoomRealtime(
  getClient: () => RoomRealtimeClient,
  dependencies: Partial<RoomRealtimeLifecycleDependencies> = {},
): RoomRealtimePort {
  const lifecycle = { ...defaultLifecycleDependencies, ...dependencies };

  return {
    subscribe(
      roomCode,
      {
        onConnectionState,
        onDiagnostic,
        onEvent,
        onSnapshotConvergenceRequested,
      },
    ) {
      let disposed = false;
      let generation = 0;
      let attempt = 0;
      let retryStartedAt: number | undefined;
      let retryTimer: unknown;
      let exhaustionTimer: unknown;
      let attemptTimer: unknown;
      let lastConnectionState: RoomRealtimeConnectionState | undefined;
      let active:
        | {
            channel: RealtimeChannel;
            client: RoomRealtimeClient;
            generation: number;
          }
        | undefined;

      reportConnectionState("connecting");
      void connect();

      return () => {
        if (disposed) return;
        disposed = true;
        generation += 1;
        clearRetryTimer();
        clearExhaustionTimer();
        clearAttemptTimer();
        removeActiveChannel();
      };

      async function connect() {
        if (disposed) return;
        const ownedGeneration = ++generation;
        attemptTimer = lifecycle.setTimeout(
          () =>
            scheduleRetry(ownedGeneration, {
              code: active ? "subscribe" : "auth-session",
            }),
          roomSyncPolicy.realtimeAttemptTimeoutMs,
        );
        let client: RoomRealtimeClient;
        try {
          client = getClient();
        } catch {
          scheduleRetry(ownedGeneration, { code: "auth-session" });
          return;
        }

        let session: Awaited<ReturnType<typeof ensureSession>>;
        try {
          session = await ensureSession(client);
        } catch {
          scheduleRetry(ownedGeneration, { code: "auth-session" });
          return;
        }
        if (!isCurrent(ownedGeneration)) return;
        if (!session.ok) {
          scheduleRetry(ownedGeneration, { code: session.code });
          return;
        }

        try {
          await client.realtime.setAuth(session.accessToken);
        } catch {
          scheduleRetry(ownedGeneration, { code: "realtime-auth" });
          return;
        }
        if (!isCurrent(ownedGeneration)) return;

        try {
          const channel = client
            .channel(`room:${roomCode}`, {
              config: {
                broadcast: { self: true },
                private: true,
              },
            })
            .on(
              "broadcast",
              { event: roomRealtimeBroadcastEventNames.provisional },
              ({ payload }) => {
                if (isCurrent(ownedGeneration)) {
                  receiveLiveEvent(
                    payload,
                    roomCode,
                    onEvent,
                    reportDiagnostic,
                  );
                }
              },
            )
            .on(
              "broadcast",
              { event: roomRealtimeBroadcastEventNames.authoritative },
              ({ payload }) => {
                if (isCurrent(ownedGeneration)) {
                  receiveLiveEvent(
                    payload,
                    roomCode,
                    onEvent,
                    reportDiagnostic,
                  );
                }
              },
            )
            .on(
              "broadcast",
              { event: roomRealtimeBroadcastEventNames.rejected },
              ({ payload }) => {
                if (isCurrent(ownedGeneration)) {
                  receiveLiveEvent(
                    payload,
                    roomCode,
                    onEvent,
                    reportDiagnostic,
                  );
                }
              },
            );

          active = { channel, client, generation: ownedGeneration };
          channel.subscribe((status) => {
            if (!isCurrent(ownedGeneration)) return;
            if (status === "SUBSCRIBED") {
              markConnected();
              onSnapshotConvergenceRequested?.();
              return;
            }
            if (isSubscribeFailure(status)) {
              scheduleRetry(ownedGeneration, {
                code: "subscribe",
                status,
              });
            }
          });
        } catch {
          scheduleRetry(ownedGeneration, { code: "subscribe" });
        }
      }

      function scheduleRetry(
        failedGeneration: number,
        diagnostic: RoomRealtimeDiagnostic,
      ) {
        if (!isCurrent(failedGeneration)) return;
        reportDiagnostic(diagnostic);
        clearAttemptTimer();
        generation += 1;
        removeActiveChannel(failedGeneration);

        if (retryStartedAt === undefined) {
          retryStartedAt = lifecycle.now();
          exhaustionTimer = lifecycle.setTimeout(
            exhaust,
            roomSyncPolicy.realtimeRetryWindowMs,
          );
        }

        const schedule = roomRealtimeRetrySchedule({
          attempt,
          now: lifecycle.now(),
          random: lifecycle.random(),
          startedAt: retryStartedAt,
        });
        if (schedule.exhausted) {
          exhaust();
          return;
        }

        reportConnectionState("retrying");
        clearRetryTimer();
        attempt += 1;
        retryTimer = lifecycle.setTimeout(() => {
          retryTimer = undefined;
          void connect();
        }, schedule.delayMs);
      }

      function markConnected() {
        clearAttemptTimer();
        attempt = 0;
        retryStartedAt = undefined;
        clearRetryTimer();
        clearExhaustionTimer();
        reportConnectionState("connected");
      }

      function exhaust() {
        if (disposed || retryStartedAt === undefined) return;
        generation += 1;
        clearRetryTimer();
        clearExhaustionTimer();
        clearAttemptTimer();
        removeActiveChannel();
        reportConnectionState("exhausted");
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

      function clearAttemptTimer() {
        if (attemptTimer === undefined) return;
        lifecycle.clearTimeout(attemptTimer);
        attemptTimer = undefined;
      }

      function clearExhaustionTimer() {
        if (exhaustionTimer === undefined) return;
        lifecycle.clearTimeout(exhaustionTimer);
        exhaustionTimer = undefined;
      }

      function isCurrent(ownedGeneration: number) {
        return !disposed && generation === ownedGeneration;
      }

      function reportConnectionState(state: RoomRealtimeConnectionState) {
        if (disposed || lastConnectionState === state) return;
        lastConnectionState = state;
        onConnectionState?.(state);
      }

      function reportDiagnostic(diagnostic: RoomRealtimeDiagnostic) {
        if (!disposed) onDiagnostic?.(diagnostic);
      }
    },
  };
}

function receiveLiveEvent(
  payload: unknown,
  roomCode: string,
  onEvent: (
    event: import("../../../../domain/room/events.ts").RoomRealtimeLiveEvent,
  ) => void,
  onDiagnostic: (diagnostic: RoomRealtimeDiagnostic) => void,
) {
  const parsed = roomRealtimeLiveEventSchema.safeParse(payload);
  if (!parsed.success) {
    onDiagnostic({ code: "payload" });
    return;
  }
  if (parsed.data.roomCode === roomCode) onEvent(parsed.data);
}

async function ensureSession(client: RoomRealtimeClient) {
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

function isSubscribeFailure(status: string) {
  return (
    status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED"
  );
}

export const supabaseRoomRealtime = createSupabaseRoomRealtime(
  () => getSupabaseBrowser() as unknown as RoomRealtimeClient,
);
