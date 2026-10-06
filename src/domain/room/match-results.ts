import type { SetScore } from "../match/types.ts";
import type { RoomRealtimeSnapshot } from "./events.ts";
import type { ScoreOperation } from "./score-crdt.ts";
import type { MatchDraftSnapshot } from "./types.ts";

export type SaveMatchDraftInput =
  | {
      matchId: string;
      operation: ScoreOperation;
      initialServers?: Array<{ setIndex: number; initialServer: "A" | "B" }>;
    }
  | { activeSetIndex: number; matchId: string; sets: SetScore[] };

export type ChangeMatchDraftScoreInput = ScoreOperation;

export type SelectMatchSetWinnerInput = {
  matchId: string;
  setIndex: number;
  winner: "A" | "B";
};

export type MatchSetServerInput = {
  matchId: string;
  setIndex: number;
};

export type MatchDraftSaveWarning = "broadcast-delayed";

export type MatchDraftSaveResult =
  | {
      draft: MatchDraftSnapshot;
      kind: "draft" | "final";
      matchId: string;
      realtimeWarning?: MatchDraftSaveWarning;
      refreshRoom: boolean;
      revision: number;
      snapshot: RoomRealtimeSnapshot;
    }
  | {
      kind: "clear";
      matchId: string;
      realtimeWarning?: MatchDraftSaveWarning;
      refreshRoom: boolean;
      revision: number;
      snapshot: RoomRealtimeSnapshot;
    };
