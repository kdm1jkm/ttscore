import {
  activeDraftSetIndex,
  clampDraftIndex,
  type DraftSetScore,
} from "../../../../../domain/room-scoring.ts";
import type {
  ScoringRule,
  SetScore,
} from "../../../../../domain/tournament.ts";
import type { MatchDraft } from "../../_matches/room-match-utils.ts";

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

function initialMatchSets(match: MatchSetsSource, isFinal: boolean) {
  const sets = initialMatchSetSource(match, isFinal);

  return sets.length > 0 ? sets : [{}];
}

function initialMatchSetSource(
  match: MatchSetsSource,
  isFinal: boolean,
): DraftSetScore[] {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets;
}

function initialActiveSetIndex(
  sets: DraftSetScore[],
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
