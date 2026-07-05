"use client";

import { useCallback, useState } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import {
  createSetDraft,
  initialActiveSetIndex,
  initialMatchSets,
  type MatchDraft,
  type SetDraft,
} from "./match-input-draft";

type Match = RoomSnapshot["matches"][number];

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
  const currentSet = sets[activeSetIndex] ?? {
    key: "pending-set",
    playerAScore: 0,
    playerBScore: 0,
  };

  function goToSet(index: number) {
    const nextIndex = Math.max(0, Math.min(index, scoringRule.bestOfSets - 1));

    setActiveSetIndex(nextIndex);
  }

  const replaceWithRemote = useCallback(
    (draft: MatchDraft) => {
      setSets(draft.sets.map(createSetDraft));
      setActiveSetIndex(
        Math.max(0, Math.min(draft.activeSetIndex, scoringRule.bestOfSets - 1)),
      );
    },
    [scoringRule],
  );

  const clearRemoteDraft = useCallback(() => {
    setSets([{ key: "pending-set", playerAScore: 0, playerBScore: 0 }]);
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
