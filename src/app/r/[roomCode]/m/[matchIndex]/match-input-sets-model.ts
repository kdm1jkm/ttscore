import {
  activeDraftSetIndex,
  clampDraftIndex,
} from "../../../../../server/room-scoring.ts";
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
  startingSetScore = emptySetScore(),
) {
  const sets = initialMatchSets(match, isFinal, startingSetScore);

  return {
    activeSetIndex: initialActiveSetIndex(sets, isFinal, scoringRule),
    sets,
  };
}

function initialMatchSets(
  match: MatchSetsSource,
  isFinal: boolean,
  startingSetScore: SetScore,
) {
  const sets = initialMatchSetSource(match, isFinal);

  return sets.length > 0 ? sets : [startingSetScore];
}

function initialMatchSetSource(match: MatchSetsSource, isFinal: boolean) {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets;
}

function initialActiveSetIndex(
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
  return clampDraftIndex(value, scoringRule.bestOfSets);
}
