import type { SetScore } from "../match/types.ts";
import type { DraftScoreChange } from "./scoring.ts";
import type { MatchDraftSnapshot } from "./types.ts";

export type SaveMatchDraftInput = {
  activeSetIndex: number;
  matchId: string;
  sets: SetScore[];
};

export type ChangeMatchDraftScoreInput = DraftScoreChange & {
  matchId: string;
};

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
    }
  | {
      kind: "clear";
      matchId: string;
      realtimeWarning?: MatchDraftSaveWarning;
      refreshRoom: boolean;
      revision: number;
    };
