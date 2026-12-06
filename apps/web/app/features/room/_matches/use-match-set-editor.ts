import { createBrowserUuidV7String } from "@ttscore/domain/lib/uuid-v7";
import type {
  DetailedSetResult,
  ScoringRule,
} from "@ttscore/domain/match/types";
import { useState } from "react";
import {
  backspacedScore,
  defaultScoreText,
  pushedScoreDigit,
  scoreTextValue,
} from "@/components/ui/number-keypad-model";
import {
  useRoomSyncActions,
  useRoomSyncStoreApi,
} from "../sync/room-sync-provider";
import {
  editableSetsForMatch,
  keptEditedTargetAfterSave,
  type MatchSetEditPlayer,
  matchDraftSaveInput,
  updatedEditedSetTargetScore,
} from "./match-set-editing";
import type { MatchTableMatch } from "./room-match-utils";

export type { MatchSetEditPlayer } from "./match-set-editing";

export type MatchSetEditTarget = {
  match: MatchTableMatch;
  setIndex: number;
  sets: DetailedSetResult[];
  originalSets: readonly DetailedSetResult[];
};
export type MatchSetKeypadTarget = {
  player: MatchSetEditPlayer;
  replaceOnNextDigit: boolean;
};

export function useMatchSetEditor({
  roomCode,
  scoringRule,
}: {
  roomCode: string;
  scoringRule: ScoringRule;
}) {
  const [editTarget, setEditTarget] = useState<MatchSetEditTarget | null>(null);
  const [keypadTarget, setKeypadTarget] = useState<MatchSetKeypadTarget | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const liveStore = useRoomSyncStoreApi();
  const { editScores } = useRoomSyncActions();

  function openSetEditor(match: MatchTableMatch, setIndex: number) {
    const latest = liveStore.getState();
    const latestMatch = latest.snapshot.matches.find(
      (candidate) => candidate.id === match.id,
    );
    if (!latestMatch) return;
    const sets = editableSetsForMatch(latestMatch, {}, scoringRule);
    setEditTarget({
      match: latestMatch,
      setIndex,
      sets,
      originalSets: Object.freeze(sets.map((set) => Object.freeze({ ...set }))),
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
      setKeypadTarget({ player, replaceOnNextDigit: true });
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
      keypadTarget.replaceOnNextDigit
        ? scoreTextValue(digit)
        : pushedScoreDigit(current, digit),
    );
    setKeypadTarget({
      player: keypadTarget.player,
      replaceOnNextDigit: false,
    });
  }

  function backspaceKeypad() {
    if (keypadTarget) {
      updateEditingScore(keypadTarget.player, backspacedScore);
      setKeypadTarget({
        player: keypadTarget.player,
        replaceOnNextDigit: false,
      });
    }
  }

  function clearKeypad() {
    if (keypadTarget) {
      updateEditingScore(keypadTarget.player, () =>
        scoreTextValue(defaultScoreText),
      );
      setKeypadTarget({
        player: keypadTarget.player,
        replaceOnNextDigit: false,
      });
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
      return updatedEditedSetTargetScore(current, player, nextValue);
    });
  }

  async function persistEditedSets(
    target: MatchSetEditTarget,
    sets: DetailedSetResult[],
  ) {
    const id = createBrowserUuidV7String();
    const input = matchDraftSaveInput({
      match: target.match,
      roomCode,
      sets,
      originalSets: target.originalSets,
      id,
    });
    if (!input) return;
    setSaving(true);
    setSaveError("");

    try {
      await editScores(target.match.id, input.operation.changes, (applied) => {
        setEditTarget((current) => {
          if (
            !current ||
            current.match.id !== target.match.id ||
            current.setIndex !== target.setIndex
          )
            return current;
          const originalSets = current.originalSets.map((set) => ({ ...set }));
          for (const { setIndex, player, delta } of applied) {
            const key = player === "A" ? "playerAScore" : "playerBScore";
            originalSets[setIndex][key] += delta;
          }
          return { ...current, originalSets };
        });
      });
      const latest = liveStore
        .getState()
        .snapshot.matches.find((m) => m.id === target.match.id);
      if (latest) {
        const saved = editableSetsForMatch(latest, {}, scoringRule);
        setEditTarget((current) =>
          keptEditedTargetAfterSave(current, {
            ...target,
            sets: saved,
            originalSets: saved,
          }),
        );
      }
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
