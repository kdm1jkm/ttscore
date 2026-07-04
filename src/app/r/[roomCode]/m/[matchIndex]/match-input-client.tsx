"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { correctResultAction, submitResultAction } from "@/app/actions/rooms";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import {
  createSetDraft,
  type DisplaySide,
  displayName,
  displayScore,
  initialActiveSetIndex,
  initialMatchSets,
  type PlayerKey,
  playerForDisplaySide,
  type SetDraft,
  type SetScore,
  setSummary,
  setsToText,
} from "./match-input-draft";
import { MatchInputFooter, MatchInputHeader } from "./match-input-layout";
import {
  validateLocalSets,
  validateSetCompletion,
} from "./match-input-validation";
import { ScoreSide, sanitizeScore } from "./match-score-controls";
import { useMatchDraftSync } from "./use-match-draft-sync";

type Match = RoomSnapshot["matches"][number];

export function MatchInputClient({
  snapshot,
  match,
  matchIndex,
}: {
  snapshot: RoomSnapshot;
  match: Match;
  matchIndex: number;
}) {
  const router = useRouter();
  const isFinal = match.status === "completed" || match.status === "corrected";
  const initialDraftSets = initialMatchSets(match, isFinal);
  const [sets, setSets] = useState<SetDraft[]>(
    initialDraftSets.map(createSetDraft),
  );
  const [activeSetIndex, setActiveSetIndex] = useState(() =>
    initialActiveSetIndex(match, initialDraftSets),
  );
  const [swapped, setSwapped] = useState(false);
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useFullscreenWakeLock();
  const currentSet = sets[activeSetIndex] ?? sets[0];
  const roomCode = snapshot.room.code;
  const canSubmit = !snapshot.room.isCompleted;
  const action = isFinal ? correctResultAction : submitResultAction;
  const validation = useMemo(
    () => validateLocalSets(sets, snapshot.room.scoringRule),
    [sets, snapshot.room.scoringRule],
  );
  const currentSetCompletion = validateSetCompletion(
    currentSet,
    snapshot.room.scoringRule,
  );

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

  function stepDisplaySide(side: DisplaySide, delta: number) {
    stepPoint(playerForDisplaySide(swapped, side), delta);
  }

  function setDisplaySide(side: DisplaySide, score: number) {
    setPoint(playerForDisplaySide(swapped, side), score);
  }

  function goPreviousSet() {
    setActiveSetIndex((current) => Math.max(0, current - 1));
  }

  function goNextSet() {
    const nextIndex = activeSetIndex + 1;

    if (sets[nextIndex]) {
      setActiveSetIndex(nextIndex);
      return;
    }

    if (sets.length >= snapshot.room.scoringRule.bestOfSets) {
      return;
    }

    setSets((current) => [
      ...current,
      createSetDraft({ playerAScore: 0, playerBScore: 0 }),
    ]);
    setActiveSetIndex(nextIndex);
  }

  async function goBackToRoom() {
    await exitFullscreen();
    router.push(`/r/${roomCode}`);
  }

  const leftName = displayName(match, swapped, "left");
  const rightName = displayName(match, swapped, "right");
  const leftScore = displayScore(currentSet, swapped, "left");
  const rightScore = displayScore(currentSet, swapped, "right");
  const canGoNext =
    activeSetIndex < sets.length - 1 ||
    sets.length < snapshot.room.scoringRule.bestOfSets;
  const canAdvanceToNextSet =
    canGoNext && currentSetCompletion.ok && !validation.ok;
  const guidance =
    validation.ok || currentSetCompletion.ok
      ? ""
      : currentSetCompletion.message;
  const summary = setSummary(sets, activeSetIndex);
  const handleRemoteDraft = useCallback(
    (draftSets: SetScore[], index: number) => {
      setSets(draftSets.map(createSetDraft));
      setActiveSetIndex(Math.min(index, draftSets.length - 1));
    },
    [],
  );

  useMatchDraftSync({
    activeSetIndex,
    canSubmit,
    isFinal,
    matchId: match.id,
    onRemoteDraft: handleRemoteDraft,
    roomCode,
    sets,
  });

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <form
        action={action}
        className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)_auto]"
      >
        <input type="hidden" name="roomCode" value={roomCode} />
        <input type="hidden" name="matchId" value={match.id} />
        <input type="hidden" name="matchIndex" value={matchIndex} />
        <input type="hidden" name="sets" value={setsToText(sets)} />

        <MatchInputHeader
          activeSetNumber={activeSetIndex + 1}
          fullscreenAvailable={fullscreenAvailable}
          isFinal={isFinal}
          isFullscreen={isFullscreen}
          matchFormat={snapshot.room.matchFormat}
          onBack={goBackToRoom}
          onToggleFullscreen={toggleFullscreen}
          setCount={sets.length}
          title={`${match.player_a_name} vs ${match.player_b_name}`}
        />

        <section className="grid min-h-0 items-stretch gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={leftName}
            score={leftScore}
            onScoreChange={(score) => setDisplaySide("left", score)}
          />
          <div className="grid min-w-3 place-items-center">
            <span className="font-mono text-[clamp(24px,6vmin,56px)] font-black text-muted-foreground/45">
              :
            </span>
          </div>
          <ScoreSide
            label={rightName}
            score={rightScore}
            onScoreChange={(score) => setDisplaySide("right", score)}
          />
        </section>

        <MatchInputFooter
          activeSetIndex={activeSetIndex}
          canAdvanceToNextSet={canAdvanceToNextSet}
          canSubmit={canSubmit}
          guidance={guidance}
          isFinal={isFinal}
          isValidResult={validation.ok}
          leftName={leftName}
          onBack={goBackToRoom}
          onLeftMinus={() => stepDisplaySide("left", -1)}
          onLeftPlus={() => stepDisplaySide("left", 1)}
          onNextSet={goNextSet}
          onPreviousSet={goPreviousSet}
          onRightMinus={() => stepDisplaySide("right", -1)}
          onRightPlus={() => stepDisplaySide("right", 1)}
          onSwap={() => setSwapped((current) => !current)}
          rightName={rightName}
          summary={summary}
          targetPoints={snapshot.room.scoringRule.targetPoints}
        />
      </form>
    </main>
  );
}
