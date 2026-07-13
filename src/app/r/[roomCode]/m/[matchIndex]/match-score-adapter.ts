import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import { supabaseRoomRealtime } from "../../supabase-room-realtime";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  saveScore: changeMatchDraftScoreAction,
  subscribe: (roomCode, { onReconnect, onScore }) =>
    supabaseRoomRealtime.subscribe(roomCode, {
      onDocumentChanged: () => {},
      onReconnect,
      onScore,
    }),
};
