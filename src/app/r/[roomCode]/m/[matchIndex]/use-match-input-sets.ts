"use client";

import { useCallback, useState } from "react";
import type { RoomSnapshot } from "@/server/rooms";
import {
  createSetDraft,
  initialActiveSetIndex,
  initialMatchSets,
  type PlayerKey,
  type SetDraft,
  type SetScore,
  sanitizeScore,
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

  function updateSet(
    index: number,
    next: SetScore | ((current: SetScore) => SetScore),
  ) {
    setSets((current) => {
      const nextSets =
        index < current.length
          ? current
          : [
              ...current,
              ...Array.from({ length: index - current.length + 1 }, () =>
                createSetDraft({ playerAScore: 0, playerBScore: 0 }),
              ),
            ];

      return nextSets.map((set, setIndex) => {
        if (setIndex !== index) {
          return set;
        }

        const nextSet = typeof next === "function" ? next(set) : next;

        return { ...nextSet, key: set.key };
      });
    });
  }

  function stepPoint(player: PlayerKey, delta: number) {
    const key = player === "A" ? "playerAScore" : "playerBScore";
    updateSet(activeSetIndex, (set) => ({
      ...set,
      [key]: Math.max(0, set[key] + delta),
    }));
  }

  function setPoint(player: PlayerKey, score: number) {
    const key = player === "A" ? "playerAScore" : "playerBScore";
    updateSet(activeSetIndex, (set) => ({
      ...set,
      [key]: sanitizeScore(score),
    }));
  }

  function goNextSet() {
    const nextIndex = activeSetIndex + 1;

    if (nextIndex >= scoringRule.bestOfSets) {
      return;
    }

    setActiveSetIndex(nextIndex);
  }

  function goToSet(index: number) {
    const nextIndex = Math.max(0, Math.min(index, scoringRule.bestOfSets - 1));

    setActiveSetIndex(nextIndex);
  }

  const replaceWithRemote = useCallback(
    (draftSets: SetScore[]) => {
      setSets(draftSets.map(createSetDraft));
      setActiveSetIndex((current) =>
        Math.max(0, Math.min(current, scoringRule.bestOfSets - 1)),
      );
    },
    [scoringRule],
  );

  return {
    activeSetIndex,
    currentSet,
    goNextSet,
    goToSet,
    replaceWithRemote,
    setPoint,
    sets,
    stepPoint,
  };
}
