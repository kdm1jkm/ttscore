import { validSetWindow } from "@ttscore/domain/match/set-window";
import type { ScoringRule, SetScore } from "@ttscore/domain/match/types";
import {
  clampDraftIndex,
  type DraftSetScore,
  hasDraftSetInput,
} from "@ttscore/domain/room/scoring";
import type { MatchDraft } from "../../_matches/room-match-utils.ts";

export type MatchSetsSource = {
  draft: MatchDraft | null;
  sets: SetScore[];
  remainingSets?: DraftSetScore[];
};

export function initialMatchInputState(
  match: MatchSetsSource,
  isFinal: boolean,
  scoringRule: ScoringRule,
) {
  const sets = initialMatchSets(match, isFinal);

  return {
    activeSetIndex: validSetWindow(sets, scoringRule).currentSetIndex,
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

  return [...match.sets, ...(match.remainingSets ?? [])];
}

export function clampActiveSetIndex(value: unknown, scoringRule: ScoringRule) {
  return clampDraftIndex(value, scoringRule.bestOfSets);
}

export function nextMatchInputSetIndex({
  activeSetIndex,
  scoringRule,
  sets,
}: {
  activeSetIndex: number;
  scoringRule: ScoringRule;
  sets: DraftSetScore[];
}) {
  const setWindow = validSetWindow(sets, scoringRule);
  const nextSetIndex = setWindow.progressSetIndex;

  if (
    setWindow.matchComplete ||
    nextSetIndex === 0 ||
    nextSetIndex >= scoringRule.bestOfSets ||
    activeSetIndex !== nextSetIndex - 1 ||
    sets.slice(nextSetIndex).some(hasDraftSetInput)
  ) {
    return null;
  }

  return nextSetIndex;
}
