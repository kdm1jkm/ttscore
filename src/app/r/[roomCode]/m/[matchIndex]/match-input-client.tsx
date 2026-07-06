"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { ScoringRule } from "@/server/tournament";
import { isFinalMatch, type MatchTableMatch } from "../../room-match-utils";
import { roomHref } from "../../room-tabs";
import { matchInputDisplay } from "./match-input-draft";
import { MatchSetStrip } from "./match-input-layout";
import {
  validateLocalSets,
  validateSetCompletion,
} from "./match-input-validation";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { ScoreSide, ScoreStepButtons } from "./match-score-controls";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";

type MatchInputRoom = {
  code: string;
  isCompleted: boolean;
  scoringRule: ScoringRule;
};

export function MatchInputClient({
  match,
  room,
}: {
  match: MatchTableMatch;
  room: MatchInputRoom;
}) {
  const router = useRouter();
  const isRoomCompleted = room.isCompleted;
  const isFinal = isFinalMatch(match.status);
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
    scoringRule: room.scoringRule,
  });
  const { fullscreenAvailable, isFullscreen, toggleFullscreen } =
    useFullscreenWakeLock();
  const roomCode = room.code;
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
  const validation = useMemo(
    () => validateLocalSets(sets, room.scoringRule),
    [sets, room.scoringRule],
  );
  const currentSetCompletion = validateSetCompletion(
    currentSet,
    room.scoringRule,
  );
  const { setDisplaySide, stepDisplaySide } = useMatchScoreSync({
    activeSetIndex,
    clearRemoteDraft,
    matchId: match.id,
    replaceWithRemote,
    roomCode,
    swapped,
  });

  function goBackToPreviousView() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }

    router.push(roomHref(roomCode));
  }

  const display = matchInputDisplay({
    currentSet,
    match,
    scoringRule: room.scoringRule,
    sets,
    swapped,
  });
  const guidance =
    validation.ok || currentSetCompletion.ok
      ? ""
      : currentSetCompletion.message;
  if (isRoomCompleted) {
    return (
      <MatchReadOnlyScreen
        activeSetIndex={activeSetIndex}
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        leftName={display.leftName}
        onBack={goBackToPreviousView}
        onToggleFullscreen={toggleFullscreen}
        rightName={display.rightName}
        setCards={display.setCards}
        sets={sets}
        swapped={swapped}
      />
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
          sets={display.setCards}
        />

        <MatchInputGuidance guidance={guidance} />

        <section className="grid min-h-0 items-center gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={display.leftName}
            score={display.leftScore}
            onScoreChange={(score) => setDisplaySide("left", score)}
          />
          <div className="grid min-w-3 place-items-center">
            <span className="font-mono text-[clamp(22px,5vmin,44px)] font-black text-muted-foreground/45">
              :
            </span>
          </div>
          <ScoreSide
            label={display.rightName}
            score={display.rightScore}
            onScoreChange={(score) => setDisplaySide("right", score)}
          />
        </section>

        <MatchInputFooter
          leftName={display.leftName}
          onLeftMinus={() => stepDisplaySide("left", -1)}
          onLeftPlus={() => stepDisplaySide("left", 1)}
          onRightMinus={() => stepDisplaySide("right", -1)}
          onRightPlus={() => stepDisplaySide("right", 1)}
          rightName={display.rightName}
        />
      </div>
    </main>
  );
}

function MatchInputGuidance({ guidance }: { guidance: string }) {
  return (
    <p
      className={`m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
        guidance ? "" : "invisible"
      }`}
    >
      {guidance || "안내"}
    </p>
  );
}

function MatchInputFooter({
  leftName,
  rightName,
  onLeftMinus,
  onLeftPlus,
  onRightMinus,
  onRightPlus,
}: {
  leftName: string;
  rightName: string;
  onLeftMinus: () => void;
  onLeftPlus: () => void;
  onRightMinus: () => void;
  onRightPlus: () => void;
}) {
  return (
    <footer className="grid min-h-0">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2">
        <ScoreStepButtons
          label={leftName}
          onMinus={onLeftMinus}
          onPlus={onLeftPlus}
        />
        <span className="w-3" aria-hidden="true" />
        <ScoreStepButtons
          label={rightName}
          onMinus={onRightMinus}
          onPlus={onRightPlus}
        />
      </div>
    </footer>
  );
}
