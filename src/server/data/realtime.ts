import "server-only";

export {
  createSupabaseEventCompetitionRealtimePublisher,
  type EventCompetitionRealtimePublisher,
  SupabaseEventCompetitionRealtimeBroadcastError,
  type SupabaseEventCompetitionRealtimePublisherOptions,
} from "./event-competition-realtime-publisher.ts";
export {
  createSupabaseRoomRealtimePublisher,
  type RoomRealtimePublisher,
  type SupabaseRoomRealtimePublisherOptions,
} from "./realtime-publisher.ts";

import { createSupabaseEventCompetitionRealtimePublisher } from "./event-competition-realtime-publisher.ts";
import { createSupabaseRoomRealtimePublisher } from "./realtime-publisher.ts";

export const supabaseEventCompetitionRealtimePublisher =
  createSupabaseEventCompetitionRealtimePublisher();

export const supabaseRoomRealtimePublisher =
  createSupabaseRoomRealtimePublisher();
