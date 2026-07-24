"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  type EventCompetitionRealtimeDiagnostic,
  type EventCompetitionRealtimeEvent,
  type EventCompetitionRealtimeResource,
  eventCompetitionRealtimeBroadcastEventNames,
  eventCompetitionRealtimeEventSchema,
  eventCompetitionRealtimeTopic,
  isEventCompetitionSubscribeFailure,
  shouldRefreshEventCompetitionSnapshot,
} from "@/domain/event-competition-realtime";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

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

export type EventCompetitionRealtimeTarget =
  EventCompetitionRealtimeResource & {
    revision: number;
  };

export type EventCompetitionRealtimeHandlers = {
  onDiagnostic?: (diagnostic: EventCompetitionRealtimeDiagnostic) => void;
  onEvent: (event: EventCompetitionRealtimeEvent) => void;
};

export type EventCompetitionRealtimePort = {
  subscribe: (
    resource: EventCompetitionRealtimeResource,
    handlers: EventCompetitionRealtimeHandlers,
  ) => () => void;
};

export function EventCompetitionRealtimeRefresh({
  children,
  realtime = supabaseEventCompetitionRealtime,
  targets,
}: {
  children: ReactNode;
  realtime?: EventCompetitionRealtimePort;
  targets: EventCompetitionRealtimeTarget[];
}) {
  const router = useRouter();
  const refreshPendingRef = useRef(false);
  const [diagnostic, setDiagnostic] =
    useState<EventCompetitionRealtimeDiagnostic | null>(null);

  useEffect(() => {
    const disposers = targets.map((target) =>
      realtime.subscribe(target, {
        onDiagnostic: setDiagnostic,
        onEvent: (event) => {
          const current = targets.find(
            (candidate) =>
              candidate.kind === event.resource.kind &&
              candidate.code === event.resource.code,
          );
          if (
            !current ||
            !shouldRefreshEventCompetitionSnapshot({ event, current }) ||
            refreshPendingRef.current
          ) {
            return;
          }

          refreshPendingRef.current = true;
          try {
            router.refresh();
          } catch {
            setDiagnostic({ code: "snapshot-refresh" });
          } finally {
            window.setTimeout(() => {
              refreshPendingRef.current = false;
            }, 250);
          }
        },
      }),
    );

    return () => {
      for (const dispose of disposers) dispose();
    };
  }, [realtime, router, targets]);

  return (
    <>
      {children}
      <p aria-live="polite" className="sr-only">
        {diagnostic
          ? eventCompetitionRealtimeDiagnosticMessage(diagnostic)
          : ""}
      </p>
    </>
  );
}

export function createSupabaseEventCompetitionRealtime(
  getClient: () => EventCompetitionRealtimeClient,
): EventCompetitionRealtimePort {
  return {
    subscribe(resource, { onDiagnostic, onEvent }) {
      let supabase: EventCompetitionRealtimeClient;
      let channel: RealtimeChannel | undefined;
      let disposed = false;
      let removed = false;
      try {
        supabase = getClient();
      } catch {
        onDiagnostic?.({ code: "auth-session" });
        return () => undefined;
      }

      const removeOwnedChannel = () => {
        if (!channel || removed) return;
        removed = true;
        void supabase.removeChannel(channel).catch(() => undefined);
      };

      void ensureSession(supabase)
        .then(async (session) => {
          if (!session.ok) {
            reportDiagnostic({ code: session.code });
            return;
          }
          if (disposed) return;

          try {
            await supabase.realtime.setAuth(session.accessToken);
          } catch {
            reportDiagnostic({ code: "realtime-auth" });
            return;
          }
          if (disposed) return;

          channel = supabase
            .channel(eventCompetitionRealtimeTopic(resource), {
              config: {
                broadcast: { self: true },
                private: true,
              },
            })
            .on(
              "broadcast",
              { event: eventCompetitionRealtimeBroadcastEventNames.changed },
              ({ payload }) =>
                receiveEvent(payload, resource, onEvent, reportDiagnostic),
            )
            .subscribe((status) => {
              if (disposed) return;
              if (isEventCompetitionSubscribeFailure(status)) {
                reportDiagnostic({ code: "subscribe", status });
              }
            });
        })
        .catch(() => reportDiagnostic({ code: "auth-session" }));

      return () => {
        disposed = true;
        removeOwnedChannel();
      };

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

function eventCompetitionRealtimeDiagnosticMessage(
  diagnostic: EventCompetitionRealtimeDiagnostic,
) {
  const suffix = diagnostic.status ? ` (${diagnostic.status})` : "";
  return `Event/Competition Realtime ${diagnostic.code}${suffix}`;
}

export const supabaseEventCompetitionRealtime =
  createSupabaseEventCompetitionRealtime(
    () => getSupabaseBrowser() as unknown as EventCompetitionRealtimeClient,
  );
