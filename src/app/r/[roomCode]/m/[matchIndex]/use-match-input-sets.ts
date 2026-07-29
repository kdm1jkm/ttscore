import { useCallback, useState } from "react";
import type { ScoringRule } from "../../../../../domain/match/types.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";
import type { MatchDraft } from "../../_matches/room-match-utils";
import {
  clampActiveSetIndex,
  initialMatchInputState,
  type MatchSetsSource,
} from "./match-input-sets-model";

type SetDraft = DraftSetScore & { key: string };

let setDraftCounter = 0;

function createSetDraft(set: DraftSetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

function createEmptySetDraft(): SetDraft {
  return { key: "pending-set" };
}

function createSetDrafts(sets: DraftSetScore[]) {
  return sets.map(createSetDraft);
}

export function useMatchInputSets({
  isFinal,
  match,
  scoringRule,
}: {
  isFinal: boolean;
  match: MatchSetsSource;
  scoringRule: ScoringRule;
}) {
  const initialState = initialMatchInputState(match, isFinal, scoringRule);
  const [sets, setSets] = useState<SetDraft[]>(() =>
    createSetDrafts(initialState.sets),
  );
  const [activeSetIndex, setActiveSetIndex] = useState(
    () => initialState.activeSetIndex,
  );
  const currentSet = sets[activeSetIndex] ?? createEmptySetDraft();

  function goToSet(index: number) {
    setActiveSetIndex(clampActiveSetIndex(index, scoringRule));
  }

  const replaceWithRemote = useCallback(
    (draft: MatchDraft) => {
      setSets(createSetDrafts(draft.sets));
      setActiveSetIndex(clampActiveSetIndex(draft.activeSetIndex, scoringRule));
    },
    [scoringRule],
  );

  const clearRemoteDraft = useCallback(() => {
    setSets([createEmptySetDraft()]);
    setActiveSetIndex(0);
  }, []);

  return {
    activeSetIndex,
    clearRemoteDraft,
    currentSet,
    goToSet,
    replaceWithRemote,
    sets,
  };
}
