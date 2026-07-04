"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { correctResultAction, submitResultAction } from "@/app/actions/rooms";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import {
  type DisplaySide,
  displayName,
  displayScore,
  playerForDisplaySide,
  setsToText,
} from "./match-input-draft";
import {
  MatchInputFooter,
  MatchInputHeader,
  MatchSetStrip,
} from "./match-input-layout";
import {
  validateLocalSets,
  validateSetCompletion,
} from "./match-input-validation";
import { ScoreSide } from "./match-score-controls";
import { useMatchDraftSync } from "./use-match-draft-sync";
import { useMatchInputSets } from "./use-match-input-sets";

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
  const [swapped, setSwapped] = useState(false);
  const {
    activeSetIndex,
    currentSet,
    goNextSet,
    goPreviousSet,
    replaceWithRemote,
    setPoint,
    sets,
    stepPoint,
  } = useMatchInputSets({
    bestOfSets: snapshot.room.scoringRule.bestOfSets,
    isFinal,
    match,
  });
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useFullscreenWakeLock();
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

  function stepDisplaySide(side: DisplaySide, delta: number) {
    stepPoint(playerForDisplaySide(swapped, side), delta);
  }

  function setDisplaySide(side: DisplaySide, score: number) {
    setPoint(playerForDisplaySide(swapped, side), score);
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
  const setCards = Array.from(
    { length: snapshot.room.scoringRule.bestOfSets },
    (_, index) => {
      const set = sets[index];

      return {
        index,
        leftScore: set ? displayScore(set, swapped, "left") : undefined,
        rightScore: set ? displayScore(set, swapped, "right") : undefined,
      };
    },
  );
  useMatchDraftSync({
    activeSetIndex,
    canSubmit,
    isFinal,
    matchId: match.id,
    onRemoteDraft: replaceWithRemote,
    roomCode,
    sets,
  });

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <form
        action={action}
        className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_minmax(0,1fr)_auto]"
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
          setCount={snapshot.room.scoringRule.bestOfSets}
          title={`${match.player_a_name} vs ${match.player_b_name}`}
        />

        <MatchSetStrip activeSetIndex={activeSetIndex} sets={setCards} />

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
        />
      </form>
    </main>
  );
}
