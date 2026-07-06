"use client";

import { useState } from "react";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import {
  appendScoreDigit,
  backspaceScoreText,
  scoreTextValue,
} from "@/lib/score-keypad";
import type { ScoringRule, SetScore } from "@/server/tournament";
import {
  editableSetsForMatch,
  type MatchSetEditPlayer,
  matchDraftSaveInput,
  updateSetScore,
} from "./match-set-editing";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";

export type { MatchSetEditPlayer } from "./match-set-editing";

export type MatchSetEditTarget = {
  match: MatchTableMatch;
  setIndex: number;
  sets: SetScore[];
};
export type MatchSetKeypadTarget = {
  player: MatchSetEditPlayer;
};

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

    updateEditingScore(keypadTarget.player, (current) =>
      pushedScoreDigit(current, digit),
    );
  }

  function backspaceKeypad() {
    if (keypadTarget) {
      updateEditingScore(keypadTarget.player, backspacedScore);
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
      await saveMatchDraftAction(
        matchDraftSaveInput({
          match: target.match,
          roomCode,
          scoringRule,
          sets,
        }),
      );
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

function pushedScoreDigit(current: number, digit: string) {
  return scoreTextValue(appendScoreDigit(String(current), digit, 2));
}

function backspacedScore(current: number) {
  return scoreTextValue(backspaceScoreText(String(current)));
}
