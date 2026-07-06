"use client";

import { useState } from "react";
import { saveMatchDraftAction } from "@/app/actions/rooms";
import { activeDraftSetIndex, clampDraftScore } from "@/server/room-scoring";
import type { RoomSnapshot } from "@/server/rooms";
import {
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "@/server/tournament";
import { type MatchDraft, sourceSetsForMatch } from "./room-match-utils";

type Match = RoomSnapshot["matches"][number];
export type MatchSetEditPlayer = "A" | "B";
export type MatchSetEditTarget = {
  match: Match;
  setIndex: number;
  sets: SetScore[];
};
export type MatchSetKeypadTarget = {
  player: MatchSetEditPlayer;
};

function editableSetsForMatch(
  match: Match,
  matchDrafts: Record<string, MatchDraft>,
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
  matchDrafts: Record<string, MatchDraft>;
  roomCode: string;
  scoringRule: ScoringRule;
}) {
  const [editTarget, setEditTarget] = useState<MatchSetEditTarget | null>(null);
  const [keypadTarget, setKeypadTarget] = useState<MatchSetKeypadTarget | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  function openSetEditor(match: Match, setIndex: number) {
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
      const currentText = String(current);
      const nextText = currentText === "0" ? digit : `${currentText}${digit}`;

      return Number.parseInt(nextText.slice(0, 2), 10);
    });
  }

  function backspaceKeypad() {
    if (keypadTarget) {
      updateEditingScore(keypadTarget.player, (current) =>
        Number.parseInt(String(current).slice(0, -1) || "0", 10),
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
        sets: current.sets.map((set, index) => {
          if (index !== current.setIndex) {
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
