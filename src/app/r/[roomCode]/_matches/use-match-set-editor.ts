import { useRef, useState } from "react";
import {
  backspacedScore,
  defaultScoreText,
  pushedScoreDigit,
  scoreTextValue,
} from "../../../../components/ui/number-keypad-model.ts";
import type {
  DetailedSetResult,
  ScoringRule,
} from "../../../../domain/match/types.ts";
import type { MatchDraftSnapshot } from "../../../../domain/room/types.ts";
import { saveMatchDraftAction } from "../../../_actions/room/actions.ts";
import { useRoomLiveStoreApi } from "../_live/room-live-state";
import {
  applyCurrentSavedMatchResult,
  matchDraftSaveWarningMessage,
} from "../m/[matchIndex]/match-score-sync-model";
import {
  editableSetsForMatch,
  keptEditedTargetAfterSave,
  type MatchSetEditPlayer,
  matchDraftSaveInput,
  updatedEditedSetTargetScore,
} from "./match-set-editing";
import type { MatchDrafts, MatchTableMatch } from "./room-match-utils";

export type { MatchSetEditPlayer } from "./match-set-editing";

function isDetailedDraftSet(
  set: MatchDraftSnapshot["sets"][number],
): set is DetailedSetResult {
  return set.playerAScore !== undefined && set.playerBScore !== undefined;
}

export type MatchSetEditTarget = {
  match: MatchTableMatch;
  setIndex: number;
  sets: DetailedSetResult[];
};
export type MatchSetKeypadTarget = {
  player: MatchSetEditPlayer;
  replaceOnNextDigit: boolean;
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
  const liveStore = useRoomLiveStoreApi();
  const highestAppliedRevision = useRef<number | null>(null);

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
    setSaving(true);
    setSaveError("");

    try {
      const result = await saveMatchDraftAction(
        matchDraftSaveInput({
          match: target.match,
          roomCode,
          scoringRule,
          sets,
        }),
      );
      applyCurrentSavedMatchResult(
        result,
        () => liveStore.getState().revision,
        highestAppliedRevision,
        (currentResult) => {
          const savedTarget = {
            ...target,
            sets:
              "draft" in currentResult
                ? currentResult.draft.sets.filter(isDetailedDraftSet)
                : [],
          };
          setEditTarget((current) =>
            keptEditedTargetAfterSave(current, savedTarget),
          );
          setSaveError(matchDraftSaveWarningMessage(currentResult));
        },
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
