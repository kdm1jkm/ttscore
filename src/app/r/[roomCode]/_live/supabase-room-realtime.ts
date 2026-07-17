import { roomRealtimeEventSchema } from "../../../../domain/room-events.ts";
import { getSupabaseBrowser } from "../../../../lib/supabase-browser.ts";
import type { RoomRealtimePort } from "./room-realtime-port";

const replayWindowMs = 5 * 60 * 1_000;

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
        broadcast: { replay: { limit: 25; since: number } };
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
    subscribe(roomCode, { onEvent, onReconnect }) {
      const supabase = getClient();
      let channel: RealtimeChannel | undefined;
      let disposed = false;
      let disconnected = false;
      let removed = false;
      let subscribed = false;

      const removeOwnedChannel = () => {
        if (!channel || removed) return;
        removed = true;
        void supabase.removeChannel(channel).catch(() => undefined);
      };

      void ensureSession(supabase)
        .then(async (accessToken) => {
          if (!accessToken || disposed) return;

          await supabase.realtime.setAuth(accessToken);
          if (disposed) return;

          channel = supabase
            .channel(`room:${roomCode}`, {
              config: {
                broadcast: {
                  replay: { limit: 25, since: Date.now() - replayWindowMs },
                },
                private: true,
              },
            })
            .on("broadcast", { event: "room:changed" }, ({ payload }) => {
              const parsed = roomRealtimeEventSchema.safeParse(payload);
              if (parsed.success && parsed.data.roomCode === roomCode) {
                onEvent(parsed.data);
              }
            })
            .subscribe((status) => {
              if (disposed) return;
              if (status === "SUBSCRIBED") {
                if (subscribed && disconnected) onReconnect();
                subscribed = true;
                disconnected = false;
                return;
              }
              if (
                subscribed &&
                (status === "CHANNEL_ERROR" ||
                  status === "TIMED_OUT" ||
                  status === "CLOSED")
              ) {
                disconnected = true;
              }
            });
        })
        .catch(() => {});

      return () => {
        disposed = true;
        removeOwnedChannel();
      };
    },
  };
}

async function ensureSession(client: RoomRealtimeClient) {
  const existing = await client.auth.getSession();
  if (existing.data.session) return existing.data.session.access_token;
  if (existing.error) return null;

  const anonymous = await client.auth.signInAnonymously();
  return anonymous.error
    ? null
    : (anonymous.data.session?.access_token ?? null);
}

export const supabaseRoomRealtime = createSupabaseRoomRealtime(
  () => getSupabaseBrowser() as unknown as RoomRealtimeClient,
);
