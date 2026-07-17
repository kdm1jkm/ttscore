import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import { supabaseRoomRealtime } from "../../_live/supabase-room-realtime";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  saveScore: changeMatchDraftScoreAction,
  subscribe: (roomCode, handlers) =>
    supabaseRoomRealtime.subscribe(roomCode, handlers),
};
