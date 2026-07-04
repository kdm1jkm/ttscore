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
  bestOfSets,
  isFinal,
  match,
}: {
  bestOfSets: number;
  isFinal: boolean;
  match: Match;
}) {
  const initialDraftSets = initialMatchSets(match, isFinal);
  const [sets, setSets] = useState<SetDraft[]>(
    initialDraftSets.map(createSetDraft),
  );
  const [activeSetIndex, setActiveSetIndex] = useState(() =>
    initialActiveSetIndex(match, initialDraftSets),
  );
  const currentSet = sets[activeSetIndex] ?? sets[0];

  function updateSet(
    index: number,
    next: SetScore | ((current: SetScore) => SetScore),
  ) {
    setSets((current) =>
      current.map((set, setIndex) => {
        if (setIndex !== index) {
          return set;
        }

        const nextSet = typeof next === "function" ? next(set) : next;

        return { ...nextSet, key: set.key };
      }),
    );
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

    if (sets[nextIndex]) {
      setActiveSetIndex(nextIndex);
      return;
    }

    if (sets.length >= bestOfSets) {
      return;
    }

    setSets((current) => [
      ...current,
      createSetDraft({ playerAScore: 0, playerBScore: 0 }),
    ]);
    setActiveSetIndex(nextIndex);
  }

  function goToSet(index: number) {
    const nextIndex = Math.max(0, Math.min(index, bestOfSets - 1));

    if (sets[nextIndex]) {
      setActiveSetIndex(nextIndex);
      return;
    }

    setSets((current) => [
      ...current,
      ...Array.from({ length: nextIndex - current.length + 1 }, () =>
        createSetDraft({ playerAScore: 0, playerBScore: 0 }),
      ),
    ]);
    setActiveSetIndex(nextIndex);
  }

  const replaceWithRemote = useCallback(
    (draftSets: SetScore[], index: number) => {
      setSets(draftSets.map(createSetDraft));
      setActiveSetIndex(Math.min(index, draftSets.length - 1));
    },
    [],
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
