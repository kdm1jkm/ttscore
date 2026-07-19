import "server-only";

export {
  createSupabaseRoomRealtimePublisher,
  type RoomRealtimePublisher,
  type SupabaseRoomRealtimePublisherOptions,
} from "./realtime-publisher.ts";

import { createSupabaseRoomRealtimePublisher } from "./realtime-publisher.ts";

export const supabaseRoomRealtimePublisher =
  createSupabaseRoomRealtimePublisher();
