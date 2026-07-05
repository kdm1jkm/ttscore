"use client";

import { useCallback, useState } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import {
  clampActiveSetIndex,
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
