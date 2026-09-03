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

// allow: SIZE_OK - client Auth and generation state must share one lifecycle closure.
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

type EventCompetitionRealtimeClient<
  Channel extends RealtimeChannel = RealtimeChannel,
> = {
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
  ) => Channel;
  realtime: {
    setAuth: (token: string) => Promise<void>;
  };
  removeChannel: (channel: Channel) => Promise<unknown>;
};

export type EventCompetitionRealtimeHandlers = {
  isObservedResource?: (resource: EventCompetitionRealtimeResource) => boolean;
  onDiagnostic?: (diagnostic: EventCompetitionRealtimeDiagnostic) => void;
  onEvent: (event: EventCompetitionRealtimeEvent) => void;
  onSubscribed?: () => void;
};

export type EventCompetitionRealtimeSubscription = {
  (): void;
  readonly resume: () => void;
};

export type EventCompetitionRealtimePort = {
  subscribe: (
    resource: EventCompetitionRealtimeResource,
    handlers: EventCompetitionRealtimeHandlers,
  ) => EventCompetitionRealtimeSubscription;
};

type AuthenticationResult =
  | { readonly ok: true }
  | {
      readonly code: "auth-anonymous" | "auth-session";
      readonly ok: false;
    };

type AuthenticationFlight = {
  readonly diagnostic: () => EventCompetitionRealtimeDiagnostic;
  readonly promise: Promise<AuthenticationResult>;
  readonly state: { invalidated: boolean };
  waiters: number;
};

type RealtimeAuthApplication = {
  appliedToken?: string;
  applying?: Promise<void>;
  desiredToken?: string;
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

export function createSupabaseEventCompetitionRealtime<
  Channel extends RealtimeChannel,
>(
  getClient: () => EventCompetitionRealtimeClient<Channel>,
  lifecycle: RealtimeLifecycle = defaultLifecycle,
): EventCompetitionRealtimePort {
  const authenticationFlights = new WeakMap<
    EventCompetitionRealtimeClient<Channel>,
    AuthenticationFlight
  >();
  const realtimeAuthApplications = new WeakMap<
    EventCompetitionRealtimeClient<Channel>,
    RealtimeAuthApplication
  >();

  async function applyRealtimeAuth(
    client: EventCompetitionRealtimeClient<Channel>,
    token: string,
  ) {
    const application = realtimeAuthApplications.get(client) ?? {};
    application.desiredToken = token;
    realtimeAuthApplications.set(client, application);

    while (application.appliedToken !== application.desiredToken) {
      if (!application.applying) {
        const targetToken = application.desiredToken;
        const applying = (async () => {
          await client.realtime.setAuth(targetToken);
          application.appliedToken = targetToken;
        })();
        application.applying = applying;
      }

      const applying = application.applying;
      try {
        await applying;
      } finally {
        if (application.applying === applying) {
          application.applying = undefined;
        }
      }
    }
  }

  function clearAuthenticationFlight(
    client: EventCompetitionRealtimeClient<Channel>,
    flight: AuthenticationFlight,
  ) {
    if (authenticationFlights.get(client) === flight) {
      authenticationFlights.delete(client);
    }
  }

  function invalidateAuthenticationFlight(
    client: EventCompetitionRealtimeClient<Channel>,
    flight: AuthenticationFlight,
  ) {
    flight.state.invalidated = true;
    clearAuthenticationFlight(client, flight);
  }

  function getAuthenticationFlight(
    client: EventCompetitionRealtimeClient<Channel>,
  ): AuthenticationFlight {
    const pending = authenticationFlights.get(client);
    if (pending) {
      pending.waiters += 1;
      return pending;
    }

    let diagnostic: EventCompetitionRealtimeDiagnostic = {
      code: "auth-session",
    };
    const state = { invalidated: false };
    const promise = (async (): Promise<AuthenticationResult> => {
      const existing = await client.auth.getSession();
      if (state.invalidated) throw new Error("Auth flight invalidated");
      let accessToken = existing.data.session?.access_token;
      if (!accessToken) {
        if (existing.error) return { code: "auth-session", ok: false };
        diagnostic = { code: "auth-anonymous" };
        const anonymous = await client.auth.signInAnonymously();
        if (state.invalidated) throw new Error("Auth flight invalidated");
        accessToken = anonymous.data.session?.access_token;
        if (anonymous.error || !accessToken) {
          return { code: "auth-anonymous", ok: false };
        }
      }

      diagnostic = { code: "realtime-auth" };
      if (state.invalidated) throw new Error("Auth flight invalidated");
      await applyRealtimeAuth(client, accessToken);
      if (state.invalidated) throw new Error("Auth flight invalidated");
      return { ok: true };
    })();
    const flight = {
      diagnostic: () => diagnostic,
      promise,
      state,
      waiters: 1,
    };
    authenticationFlights.set(client, flight);
    const clearFlight = () => clearAuthenticationFlight(client, flight);
    void promise.then(clearFlight, clearFlight);
    return flight;
  }

  return {
    subscribe(
      resource,
      { isObservedResource, onDiagnostic, onEvent, onSubscribed },
    ) {
      let disposed = false;
      let generation = 0;
      let attempt = 0;
      let retryStartedAt: number | undefined;
      let retryTimer: unknown;
      let exhaustionTimer: unknown;
      let attemptTimer: unknown;
      let exhausted = false;
      let activeAuthentication:
        | {
            client: EventCompetitionRealtimeClient<Channel>;
            flight: AuthenticationFlight;
            generation: number;
          }
        | undefined;
      let active:
        | {
            channel: Channel;
            client: EventCompetitionRealtimeClient<Channel>;
            generation: number;
          }
        | undefined;

      const subscription = () => {
        if (disposed) return;
        disposed = true;
        generation += 1;
        clearRetryTimer();
        clearExhaustionTimer();
        clearAttemptTimer();
        releaseActiveAuthentication();
        removeActiveChannel();
      };
      subscription.resume = () => {
        if (disposed || !exhausted) return;
        exhausted = false;
        attempt = 0;
        retryStartedAt = undefined;
        void connect();
      };

      void connect();

      return subscription;

      async function connect() {
        if (disposed) return;
        const ownedGeneration = generation + 1;
        generation = ownedGeneration;
        let authentication: AuthenticationFlight | undefined;
        let attemptDiagnostic: EventCompetitionRealtimeDiagnostic = {
          code: "auth-session",
        };
        clearAttemptTimer();
        attemptTimer = lifecycle.setTimeout(() => {
          releaseActiveAuthentication(ownedGeneration, true);
          fail(
            ownedGeneration,
            authentication?.diagnostic() ?? attemptDiagnostic,
          );
        }, eventCompetitionRealtimeRetryPolicy.attemptMs);

        let client: EventCompetitionRealtimeClient<Channel>;
        try {
          client = getClient();
        } catch {
          fail(ownedGeneration, attemptDiagnostic);
          return;
        }

        authentication = getAuthenticationFlight(client);
        activeAuthentication = {
          client,
          flight: authentication,
          generation: ownedGeneration,
        };
        let result: AuthenticationResult;
        try {
          result = await authentication.promise;
        } catch {
          releaseActiveAuthentication(ownedGeneration);
          fail(ownedGeneration, authentication.diagnostic());
          return;
        }
        releaseActiveAuthentication(ownedGeneration);
        if (!isCurrent(ownedGeneration)) return;
        if (!result.ok) {
          fail(ownedGeneration, { code: result.code });
          return;
        }

        authentication = undefined;
        attemptDiagnostic = { code: "subscribe" };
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
                const parsed =
                  eventCompetitionRealtimeEventSchema.safeParse(payload);
                if (!parsed.success) {
                  reportDiagnostic({ code: "payload" });
                  return;
                }
                const observed = isObservedResource
                  ? isObservedResource(parsed.data.resource)
                  : parsed.data.resource.kind === resource.kind &&
                    parsed.data.resource.code === resource.code;
                if (observed) onEvent(parsed.data);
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
        clearAttemptTimer();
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
        clearAttemptTimer();
      }

      function exhaust() {
        if (disposed || retryStartedAt === undefined) return;
        exhausted = true;
        generation += 1;
        clearRetryTimer();
        clearExhaustionTimer();
        clearAttemptTimer();
        releaseActiveAuthentication(undefined, true);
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

      function clearAttemptTimer() {
        if (attemptTimer === undefined) return;
        lifecycle.clearTimeout(attemptTimer);
        attemptTimer = undefined;
      }

      function releaseActiveAuthentication(
        expectedGeneration?: number,
        invalidateForFutureCallers = false,
      ) {
        const owned = activeAuthentication;
        if (
          !owned ||
          (expectedGeneration !== undefined &&
            owned.generation !== expectedGeneration)
        ) {
          return;
        }
        activeAuthentication = undefined;
        owned.flight.waiters = Math.max(0, owned.flight.waiters - 1);
        if (invalidateForFutureCallers || owned.flight.waiters === 0) {
          invalidateAuthenticationFlight(owned.client, owned.flight);
        }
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

export const supabaseEventCompetitionRealtime =
  createSupabaseEventCompetitionRealtime(() => getSupabaseBrowser());
