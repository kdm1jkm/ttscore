"use client";

import { useState } from "react";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import { integerOrZero } from "@/lib/numbers";
import { activeDraftSetIndex, clampDraftScore } from "@/server/room-scoring";
import {
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "@/server/tournament";
import {
  type MatchDrafts,
  type MatchTableMatch,
  sourceSetsForMatch,
} from "./room-match-utils";

export type MatchSetEditPlayer = "A" | "B";
export type MatchSetEditTarget = {
  match: MatchTableMatch;
  setIndex: number;
  sets: SetScore[];
};
export type MatchSetKeypadTarget = {
  player: MatchSetEditPlayer;
};

function editableSetsForMatch(
  match: MatchTableMatch,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  return paddedSetSlots(
    sourceSetsForMatch(match, matchDrafts, { preferEmptyDraft: false }),
    scoringRule,
  );
}

export function useMatchSetEditor({
  matchDrafts,
  roomCode,
  scoringRule,
}: {
  matchDrafts: MatchDrafts;
  roomCode: string;
  scoringRule: ScoringRule;
}) {
  const [editTarget, setEditTarget] = useState<MatchSetEditTarget | null>(null);
  const [keypadTarget, setKeypadTarget] = useState<MatchSetKeypadTarget | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  function openSetEditor(match: MatchTableMatch, setIndex: number) {
    setEditTarget({
      match,
      setIndex,
      sets: editableSetsForMatch(match, matchDrafts, scoringRule),
    });
    setKeypadTarget(null);
  }

  function closeSetEditor() {
    setEditTarget(null);
    setKeypadTarget(null);
    setSaveError("");
  }

  function openKeypad(player: MatchSetEditPlayer) {
    if (editTarget) {
      setKeypadTarget({ player });
    }
  }

  function closeKeypad() {
    setKeypadTarget(null);
  }

  function pushKeypadDigit(digit: string) {
    if (!keypadTarget) {
      return;
    }

    updateEditingScore(keypadTarget.player, (current) => {
      return keypadScoreFromText(appendKeypadDigit(String(current), digit));
    });
  }

  function backspaceKeypad() {
    if (keypadTarget) {
      updateEditingScore(keypadTarget.player, (current) =>
        keypadScoreFromText(backspaceKeypadText(String(current))),
      );
    }
  }

  function clearKeypad() {
    if (keypadTarget) {
      updateEditingScore(keypadTarget.player, () => 0);
    }
  }

  function applyKeypadScore() {
    if (!editTarget) {
      return;
    }

    setKeypadTarget(null);
    void persistEditedSets(editTarget, editTarget.sets);
  }

  function updateEditingScore(
    player: MatchSetEditPlayer,
    nextValue: (current: number) => number,
  ) {
    setEditTarget((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        sets: updateSetScore(current.sets, {
          player,
          setIndex: current.setIndex,
          nextValue,
        }),
      };
    });
  }

  async function persistEditedSets(
    target: MatchSetEditTarget,
    sets: SetScore[],
  ) {
    setSaving(true);
    setSaveError("");

    try {
      await saveMatchDraftAction({
        roomCode,
        matchId: target.match.id,
        activeSetIndex: activeDraftSetIndex(sets, scoringRule),
        sets,
      });
      setEditTarget((current) =>
        current?.match.id === target.match.id &&
        current.setIndex === target.setIndex
          ? target
          : current,
      );
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "점수를 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  return {
    applyKeypadScore,
    backspaceKeypad,
    clearKeypad,
    closeKeypad,
    closeSetEditor,
    editTarget,
    keypadTarget,
    openKeypad,
    openSetEditor,
    pushKeypadDigit,
    saveError,
    saving,
  };
}

function appendKeypadDigit(current: string, digit: string) {
  const next = current === "0" ? digit : `${current}${digit}`;

  return next.slice(0, 2);
}

function backspaceKeypadText(current: string) {
  return current.slice(0, -1) || "0";
}

function keypadScoreFromText(value: string) {
  return integerOrZero(value);
}

function updateSetScore(
  sets: SetScore[],
  {
    player,
    setIndex,
    nextValue,
  }: {
    player: MatchSetEditPlayer;
    setIndex: number;
    nextValue: (current: number) => number;
  },
) {
  return sets.map((set, index) => {
    if (index !== setIndex) {
      return set;
    }

    if (player === "A") {
      return {
        ...set,
        playerAScore: clampDraftScore(nextValue(set.playerAScore)),
      };
    }

    return {
      ...set,
      playerBScore: clampDraftScore(nextValue(set.playerBScore)),
    };
  });
}
