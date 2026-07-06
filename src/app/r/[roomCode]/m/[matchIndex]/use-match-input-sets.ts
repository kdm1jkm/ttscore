"use client";

import { useCallback, useState } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import type { SetScore } from "@/server/tournament";
import type { MatchDraft } from "../../room-match-utils";
import {
  clampActiveSetIndex,
  createEmptySetDraft,
  initialActiveSetIndex,
  initialMatchSets,
} from "./match-input-draft";

type Match = RoomSnapshot["matches"][number];
type SetDraft = SetScore & { key: string };

let setDraftCounter = 0;

function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

export function useMatchInputSets({
  isFinal,
  match,
  scoringRule,
}: {
  isFinal: boolean;
  match: Match;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
}) {
  const initialDraftSets = initialMatchSets(match, isFinal);
  const [sets, setSets] = useState<SetDraft[]>(
    initialDraftSets.map(createSetDraft),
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
      setSets(draft.sets.map(createSetDraft));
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
