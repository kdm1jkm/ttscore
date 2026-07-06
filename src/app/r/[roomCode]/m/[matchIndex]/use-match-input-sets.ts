"use client";

import { useCallback, useState } from "react";
import {
  emptySetScore,
  type ScoringRule,
  type SetScore,
} from "@/server/tournament";
import type { MatchDraft } from "../../room-match-utils";
import {
  clampActiveSetIndex,
  initialActiveSetIndex,
  initialMatchSets,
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
}: {
  isFinal: boolean;
  match: MatchSetsSource;
  scoringRule: ScoringRule;
}) {
  const initialDraftSets = initialMatchSets(match, isFinal);
  const [sets, setSets] = useState<SetDraft[]>(() =>
    createSetDrafts(initialDraftSets),
  );
  const [activeSetIndex, setActiveSetIndex] = useState(() =>
    initialActiveSetIndex(initialDraftSets, isFinal, scoringRule),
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
