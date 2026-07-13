import "server-only";

import { getSupabaseAdmin } from "./db.ts";
import type { MatchDraftSnapshot } from "./room-types.ts";

export type RoomScoreChangedEvent = {
  roomCode: string;
  matchId: string;
  revision: number;
  kind: "draft" | "final" | "clear";
  draft: MatchDraftSnapshot | null;
  refreshRoom: boolean;
};

export type RoomDocumentChangedEvent = {
  roomCode: string;
  revision: number;
};

export function realtimeRoomName(roomCode: string) {
  return `room:${roomCode}`;
}

export async function broadcastRoom(
  roomCode: string,
  event: "room:score-changed" | "room:document-changed",
  payload: RoomScoreChangedEvent | RoomDocumentChangedEvent,
) {
  const supabase = getSupabaseAdmin();
  const channel = supabase.channel(realtimeRoomName(roomCode), {
    config: { private: true },
  });
  try {
    const result = await channel.send({ event, payload, type: "broadcast" });
    if (result !== "ok") {
      console.error("Supabase realtime broadcast was not acknowledged.", {
        event,
        roomCode,
        result,
      });
    }
  } catch (error) {
    console.error("Supabase realtime broadcast failed.", {
      error,
      event,
      roomCode,
    });
  } finally {
    await supabase.removeChannel(channel);
  }
}
