import type {
  MatchDraftSaveResult,
  MatchSetServerInput,
} from "../../../../../domain/room/match-results.ts";
import type { LocalScoreOperationInput } from "./match-display-side";

export type MatchScorePort = {
  ensureServer: (
    input: MatchSetServerInput & { roomCode: string },
  ) => Promise<MatchDraftSaveResult>;
  saveScore: (input: LocalScoreOperationInput) => Promise<MatchDraftSaveResult>;
  swapServer: (
    input: MatchSetServerInput & { roomCode: string },
  ) => Promise<MatchDraftSaveResult>;
};
