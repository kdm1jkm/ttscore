import { clampZeroBasedIndex } from "../../../../../lib/numbers.ts";
import { activeDraftSetIndex } from "../../../../../server/room-scoring.ts";
import {
  emptySetScore,
  type ScoringRule,
  type SetScore,
} from "../../../../../server/tournament.ts";
import type { MatchDraft } from "../../room-match-utils.ts";

export type MatchSetsSource = {
  draft: MatchDraft | null;
  sets: SetScore[];
};

export function initialMatchInputState(
  match: MatchSetsSource,
  isFinal: boolean,
  scoringRule: ScoringRule,
) {
  const sets = initialMatchSets(match, isFinal);

  return {
    activeSetIndex: initialActiveSetIndex(sets, isFinal, scoringRule),
    sets,
  };
}

export function initialMatchSets(match: MatchSetsSource, isFinal: boolean) {
  const sets = initialMatchSetSource(match, isFinal);

  return sets.length > 0 ? sets : [emptySetScore()];
}

function initialMatchSetSource(match: MatchSetsSource, isFinal: boolean) {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets;
}

export function initialActiveSetIndex(
  sets: SetScore[],
  isFinal: boolean,
  scoringRule: ScoringRule,
) {
  if (isFinal) {
    return clampActiveSetIndex(sets.length - 1, scoringRule);
  }

  return activeDraftSetIndex(sets, scoringRule);
}

export function clampActiveSetIndex(value: unknown, scoringRule: ScoringRule) {
  return clampZeroBasedIndex(value, scoringRule.bestOfSets);
}
