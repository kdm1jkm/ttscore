import type {
  MatchDraftSaveResult,
  MatchSetServerInput,
} from "../../../../../domain/room/match-results.ts";
import type { displaySideScoreChangeInput } from "./match-display-side";

type MatchScoreChange = ReturnType<typeof displaySideScoreChangeInput>;

export type MatchScorePort = {
  ensureServer: (
    input: MatchSetServerInput & { roomCode: string },
  ) => Promise<MatchDraftSaveResult>;
  saveScore: (input: MatchScoreChange) => Promise<MatchDraftSaveResult>;
  swapServer: (
    input: MatchSetServerInput & { roomCode: string },
  ) => Promise<MatchDraftSaveResult>;
};
