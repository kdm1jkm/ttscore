import {
  changeMatchDraftScoreAction,
  ensureMatchSetInitialServerAction,
  swapMatchSetServerAction,
} from "../../../../_actions/room/actions.ts";
import type { MatchScorePort } from "./match-score-port";

export const matchScoreAdapter: MatchScorePort = {
  ensureServer: ensureMatchSetInitialServerAction,
  saveScore: changeMatchDraftScoreAction,
  swapServer: swapMatchSetServerAction,
};
