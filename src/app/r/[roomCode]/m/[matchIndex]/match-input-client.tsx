"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { changeMatchDraftScoreAction } from "@/app/actions/rooms";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { paddedSetSlots } from "@/server/tournament";
import {
  type DisplaySide,
  displayName,
  displayScore,
  playerForDisplaySide,
} from "./match-input-draft";
import {
  MatchInputFooter,
  MatchInputGuidance,
  MatchSetStrip,
} from "./match-input-layout";
import {
  validateLocalSets,
  validateSetCompletion,
} from "./match-input-validation";
import { ReadOnlyMatchResult } from "./match-read-only-result";
import { ScoreSide } from "./match-score-controls";
import { useMatchDraftSync } from "./use-match-draft-sync";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";

type Match = RoomSnapshot["matches"][number];

export function MatchInputClient({
  snapshot,
  match,
}: {
  snapshot: RoomSnapshot;
  match: Match;
}) {
  const router = useRouter();
  const isRoomCompleted = snapshot.room.isCompleted;
  const isFinal = match.status === "completed" || match.status === "corrected";
  const {
    activeSetIndex,
    clearRemoteDraft,
    currentSet,
    goToSet,
    replaceWithRemote,
    sets,
  } = useMatchInputSets({
    isFinal,
    match,
    scoringRule: snapshot.room.scoringRule,
  });
  const { fullscreenAvailable, isFullscreen, toggleFullscreen } =
    useFullscreenWakeLock();
  const roomCode = snapshot.room.code;
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
  const validation = useMemo(
    () => validateLocalSets(sets, snapshot.room.scoringRule),
    [sets, snapshot.room.scoringRule],
  );
  const currentSetCompletion = validateSetCompletion(
    currentSet,
    snapshot.room.scoringRule,
  );

  function applySavedMatchState(
    saved: Awaited<ReturnType<typeof changeMatchDraftScoreAction>>,
  ) {
    if ("draft" in saved && saved.draft) {
      replaceWithRemote(saved.draft);
      return;
    }

    clearRemoteDraft();
  }

  function stepDisplaySide(side: DisplaySide, delta: number) {
    void changeMatchDraftScoreAction({
      delta,
      matchId: match.id,
      player: playerForDisplaySide(swapped, side),
      roomCode,
      setIndex: activeSetIndex,
    }).then(applySavedMatchState);
  }

  function setDisplaySide(side: DisplaySide, score: number) {
    void changeMatchDraftScoreAction({
      matchId: match.id,
      player: playerForDisplaySide(swapped, side),
      roomCode,
      score,
      setIndex: activeSetIndex,
    }).then(applySavedMatchState);
  }

  function goBackToPreviousView() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }

    router.push(`/r/${roomCode}`);
  }

  const leftName = displayName(match, swapped, "left");
  const rightName = displayName(match, swapped, "right");
  const leftScore = displayScore(currentSet, swapped, "left");
  const rightScore = displayScore(currentSet, swapped, "right");
  const guidance =
    validation.ok || currentSetCompletion.ok
      ? ""
      : currentSetCompletion.message;
  const displaySets = paddedSetSlots(sets, snapshot.room.scoringRule);
  const setCards = Array.from(
    { length: snapshot.room.scoringRule.bestOfSets },
    (_, index) => {
      const set = displaySets[index];

      return {
        index,
        leftScore: displayScore(set, swapped, "left"),
        rightScore: displayScore(set, swapped, "right"),
      };
    },
  );
  useMatchDraftSync({
    matchId: match.id,
    onRemoteClear: clearRemoteDraft,
    onRemoteDraft: replaceWithRemote,
    roomCode,
  });

  if (isRoomCompleted) {
    return (
      <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
        <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
          <MatchSetStrip
            activeSetIndex={activeSetIndex}
            fullscreenAvailable={fullscreenAvailable}
            isFullscreen={isFullscreen}
            onBack={goBackToPreviousView}
            onToggleFullscreen={toggleFullscreen}
            sets={setCards}
          />

          <ReadOnlyMatchResult
            leftName={leftName}
            rightName={rightName}
            sets={sets}
            swapped={swapped}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_minmax(0,1fr)_auto]">
        <MatchSetStrip
          activeSetIndex={activeSetIndex}
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={goBackToPreviousView}
          onSelectSet={goToSet}
          onSwap={() => setSwapped((current) => !current)}
          onToggleFullscreen={toggleFullscreen}
          sets={setCards}
        />

        <MatchInputGuidance guidance={guidance} />

        <section className="grid min-h-0 items-center gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={leftName}
            score={leftScore}
            onScoreChange={(score) => setDisplaySide("left", score)}
          />
          <div className="grid min-w-3 place-items-center">
            <span className="font-mono text-[clamp(22px,5vmin,44px)] font-black text-muted-foreground/45">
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
          leftName={leftName}
          onLeftMinus={() => stepDisplaySide("left", -1)}
          onLeftPlus={() => stepDisplaySide("left", 1)}
          onRightMinus={() => stepDisplaySide("right", -1)}
          onRightPlus={() => stepDisplaySide("right", 1)}
          rightName={rightName}
        />
      </div>
    </main>
  );
}
