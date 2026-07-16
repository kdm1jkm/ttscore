import { useCallback, useState } from "react";
import {
  emptySetScore,
  type ScoringRule,
  type SetScore,
} from "@/domain/tournament";
import { draftSetScores, type MatchDraft } from "../../room-match-utils";
import {
  clampActiveSetIndex,
  initialMatchInputState,
  type MatchSetsSource,
} from "./match-input-sets-model";

type SetDraft = SetScore & { key: string };

let setDraftCounter = 0;

function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

function createEmptySetDraft(): SetDraft {
  return { ...emptySetScore(), key: "pending-set" };
}

function createSetDrafts(sets: SetScore[]) {
  return sets.map(createSetDraft);
}

export function useMatchInputSets({
  isFinal,
  match,
  scoringRule,
  startingSetScore,
}: {
  isFinal: boolean;
  match: MatchSetsSource;
  scoringRule: ScoringRule;
  startingSetScore: SetScore;
}) {
  const initialState = initialMatchInputState(
    match,
    isFinal,
    scoringRule,
    startingSetScore,
  );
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
      setSets(createSetDrafts(draftSetScores(draft.sets)));
      setActiveSetIndex(clampActiveSetIndex(draft.activeSetIndex, scoringRule));
    },
    [scoringRule],
  );

  const clearRemoteDraft = useCallback(() => {
    setSets([createSetDraft(startingSetScore)]);
    setActiveSetIndex(0);
  }, [startingSetScore]);

  return {
    activeSetIndex,
    clearRemoteDraft,
    currentSet,
    goToSet,
    replaceWithRemote,
    sets,
  };
}
