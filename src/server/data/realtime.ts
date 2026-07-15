import "server-only";

import type {
  RoomDocumentChangedEvent,
  RoomScoreChangedEvent,
} from "../../domain/room-events.ts";
import { getSupabaseAdmin } from "./supabase.ts";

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
