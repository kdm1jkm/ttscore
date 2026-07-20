import {
  roomRealtimeBroadcastEventNames,
  roomRealtimeLiveEventSchema,
} from "../../../../domain/room-events.ts";
import { getSupabaseBrowser } from "../../../../lib/supabase-browser.ts";
import type {
  RoomRealtimeDiagnostic,
  RoomRealtimePort,
} from "./room-realtime-port";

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

export function createSupabaseRoomRealtime(
  getClient: () => RoomRealtimeClient,
): RoomRealtimePort {
  return {
    subscribe(roomCode, { onDiagnostic, onEvent }) {
      const supabase = getClient();
      let channel: RealtimeChannel | undefined;
      let disposed = false;
      let removed = false;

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
            .channel(`room:${roomCode}`, {
              config: {
                broadcast: { self: true },
                private: true,
              },
            })
            .on(
              "broadcast",
              { event: roomRealtimeBroadcastEventNames.provisional },
              ({ payload }) => receiveLiveEvent(payload, roomCode, onEvent),
            )
            .on(
              "broadcast",
              { event: roomRealtimeBroadcastEventNames.authoritative },
              ({ payload }) => receiveLiveEvent(payload, roomCode, onEvent),
            )
            .on(
              "broadcast",
              { event: roomRealtimeBroadcastEventNames.rejected },
              ({ payload }) => receiveLiveEvent(payload, roomCode, onEvent),
            )
            .subscribe((status) => {
              if (disposed) return;
              if (isSubscribeFailure(status)) {
                reportDiagnostic({ code: "subscribe", status });
              }
            });
        })
        .catch(() => reportDiagnostic({ code: "auth-session" }));

      return () => {
        disposed = true;
        removeOwnedChannel();
      };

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
    event: import("../../../../domain/room-events.ts").RoomRealtimeLiveEvent,
  ) => void,
) {
  const parsed = roomRealtimeLiveEventSchema.safeParse(payload);
  if (parsed.success && parsed.data.roomCode === roomCode) onEvent(parsed.data);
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
