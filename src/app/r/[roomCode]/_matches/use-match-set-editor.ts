import { useRef, useState } from "react";
import { createBrowserUuidV7String } from "@/lib/uuid-v7";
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
import { projectScoreSets } from "../../../../domain/room/score-crdt.ts";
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
import type { MatchTableMatch } from "./room-match-utils";

export type { MatchSetEditPlayer } from "./match-set-editing";

export type MatchSetEditTarget = {
  match: MatchTableMatch;
  setIndex: number;
  sets: DetailedSetResult[];
  originalSets: readonly DetailedSetResult[];
  generation: string;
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
  const liveStore = useRoomLiveStoreApi();
  const highestAppliedRevision = useRef<number | null>(null);

  function openSetEditor(match: MatchTableMatch, setIndex: number) {
    const latest = liveStore.getState();
    const latestMatch = latest.snapshot.matches.find(
      (candidate) => candidate.id === match.id,
    );
    const generation = latest.snapshot.scoreState.matches[match.id]?.generation;
    if (!latestMatch || !generation) return;
    const projectedSets = projectScoreSets(
      latest.snapshot.scoreState,
      match.id,
      latestMatch.draft?.sets ?? latestMatch.sets,
    );
    const sets = editableSetsForMatch(
      latestMatch,
      {
        ...latest.matchDrafts,
        [match.id]: {
          roomCode,
          matchId: match.id,
          activeSetIndex: setIndex,
          sets: projectedSets,
        },
      },
      scoringRule,
    );
    setEditTarget({
      match: latestMatch,
      setIndex,
      sets,
      originalSets: Object.freeze(sets.map((set) => Object.freeze({ ...set }))),
      generation,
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
      generation: target.generation,
      id,
    });
    if (!input) return;
    liveStore
      .getState()
      .receiveLocalDetailedScoreChange({ ...input.operation, roomCode });
    setSaving(true);
    setSaveError("");

    try {
      const result = await saveMatchDraftAction(input);
      liveStore.getState().receiveCanonicalSnapshot(result.snapshot, id);
      applyCurrentSavedMatchResult(
        result,
        () => liveStore.getState().revision,
        highestAppliedRevision,
        (currentResult) => {
          const latest = liveStore.getState();
          const latestMatch = latest.snapshot.matches.find(
            (candidate) => candidate.id === target.match.id,
          );
          if (!latestMatch) return;
          const savedSets = editableSetsForMatch(
            latestMatch,
            latest.matchDrafts,
            scoringRule,
          );
          const savedTarget = {
            ...target,
            match: latestMatch,
            sets: savedSets,
            originalSets: Object.freeze(
              savedSets.map((set) => Object.freeze({ ...set })),
            ),
          };
          setEditTarget((current) =>
            keptEditedTargetAfterSave(current, savedTarget),
          );
          setSaveError(matchDraftSaveWarningMessage(currentResult));
        },
      );
    } catch (error) {
      liveStore.getState().rejectLocalMutation(id);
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
