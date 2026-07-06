"use client";

import { useCallback, useState } from "react";
import { activeDraftSetIndex, clampDraftIndex } from "@/server/room-scoring";
import type { RoomSnapshot } from "@/server/rooms";
import { emptySetScore, type SetScore } from "@/server/tournament";
import type { MatchDraft } from "../../room-match-utils";

type Match = RoomSnapshot["matches"][number];
type SetDraft = SetScore & { key: string };

let setDraftCounter = 0;

function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

function createEmptySetDraft(): SetDraft {
  return { ...emptySetScore(), key: "pending-set" };
}

function initialMatchSets(match: Match, isFinal: boolean) {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets.length > 0 ? match.sets : [emptySetScore()];
}

function initialActiveSetIndex(
  sets: SetScore[],
  isFinal: boolean,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  if (isFinal) {
    return clampActiveSetIndex(sets.length - 1, scoringRule);
  }

  return activeDraftSetIndex(sets, scoringRule);
}

function clampActiveSetIndex(
  value: unknown,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  return clampDraftIndex(value, scoringRule.bestOfSets);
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
