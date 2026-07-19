import {
  changeMatchDraftScoreAction,
  ensureMatchSetInitialServerAction,
  swapMatchSetServerAction,
} from "@/app/actions/rooms";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  ensureServer: ensureMatchSetInitialServerAction,
  saveScore: changeMatchDraftScoreAction,
  swapServer: swapMatchSetServerAction,
};
