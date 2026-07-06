export { validateResult } from "./tournament-result-validation.ts";
export {
  generatedMatchOrderText,
  generateRoundRobin,
  generateRoundRobinVariants,
} from "./tournament-round-robin.ts";
export {
  isScoringRule,
  scoringRuleForFormat,
  winsRequiredForRule,
} from "./tournament-rules.ts";
export {
  countSets,
  isValidSetScore,
  winnerSideFromSets,
} from "./tournament-scoring.ts";
export {
  completedSetPrefix,
  emptySetScore,
  normalizeScore,
  paddedSetSlots,
  validSetSlots,
  validSetWindow,
} from "./tournament-set-window.ts";
export {
  calculateStandings,
  isSameStandingRank,
} from "./tournament-standings.ts";
export type {
  GeneratedMatch,
  MatchFormat,
  MatchStatus,
  RoundRobinVariant,
  ScoringRule,
  SetScore,
  Standing,
  StandingInput,
} from "./tournament-types.ts";
export {
  isFinalMatchStatus,
  nextFinalMatchStatus,
} from "./tournament-types.ts";
