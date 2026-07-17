export { validateResult } from "./tournament-result-validation.ts";
export {
  generatedMatchOrderText,
  generateRoundRobin,
  generateRoundRobinVariants,
} from "./tournament-round-robin.ts";
export {
  bestOfSetsForFormat,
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
  paddedSetSlots,
  validSetSlots,
  validSetWindow,
} from "./tournament-set-window.ts";
export {
  calculateStandings,
  isSameStandingRank,
} from "./tournament-standings.ts";
export type {
  DetailedSetResult,
  GeneratedMatch,
  MatchFormat,
  MatchStatus,
  PointRule,
  RoundRobinVariant,
  ScoringRule,
  SetScore,
  Standing,
  StandingInput,
  WinnerOnlySetResult,
} from "./tournament-types.ts";
export {
  isDetailedSetResult,
  isFinalMatchStatus,
  isWinnerOnlySetResult,
  nextFinalMatchStatus,
} from "./tournament-types.ts";
