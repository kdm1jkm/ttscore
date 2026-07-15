import type {
  RoomDocumentChangedEvent,
  RoomScoreChangedEvent,
} from "@/domain/room-events";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import type { RoomRealtimePort } from "./room-realtime-port";

export const supabaseRoomRealtime: RoomRealtimePort = {
  subscribe(roomCode, { onDocumentChanged, onReconnect, onScore }) {
    const supabase = getSupabaseBrowser();
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    void supabase.auth.signInAnonymously().then(async ({ data, error }) => {
      if (disposed || error || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (disposed) return;
      channel = supabase
        .channel(`room:${roomCode}`, { config: { private: true } })
        .on("broadcast", { event: "room:document-changed" }, ({ payload }) =>
          onDocumentChanged(payload as RoomDocumentChangedEvent),
        )
        .on("broadcast", { event: "room:score-changed" }, ({ payload }) =>
          onScore(payload as RoomScoreChangedEvent),
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") onReconnect();
        });
    });

    return () => {
      disposed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  },
};
