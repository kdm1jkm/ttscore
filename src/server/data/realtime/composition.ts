import "server-only";

export {
  createSupabaseEventCompetitionRealtimePublisher,
  type EventCompetitionRealtimePublisher,
  SupabaseEventCompetitionRealtimeBroadcastError,
  type SupabaseEventCompetitionRealtimePublisherOptions,
} from "./event-competition-publisher.ts";
export {
  createSupabaseRoomRealtimePublisher,
  type RoomRealtimePublisher,
  type SupabaseRoomRealtimePublisherOptions,
} from "./room-publisher.ts";

import { createSupabaseEventCompetitionRealtimePublisher } from "./event-competition-publisher.ts";
import { createSupabaseRoomRealtimePublisher } from "./room-publisher.ts";

export const supabaseEventCompetitionRealtimePublisher =
  createSupabaseEventCompetitionRealtimePublisher();

export const supabaseRoomRealtimePublisher =
  createSupabaseRoomRealtimePublisher();
