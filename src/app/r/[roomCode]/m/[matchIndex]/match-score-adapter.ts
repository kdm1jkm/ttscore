import {
  changeMatchDraftScoreAction,
  ensureMatchSetInitialServerAction,
  swapMatchSetServerAction,
} from "@/app/actions/rooms";
import { supabaseRoomRealtime } from "../../_live/supabase-room-realtime";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  ensureServer: ensureMatchSetInitialServerAction,
  saveScore: changeMatchDraftScoreAction,
  swapServer: swapMatchSetServerAction,
  subscribe: (roomCode, handlers) =>
    supabaseRoomRealtime.subscribe(roomCode, handlers),
};
