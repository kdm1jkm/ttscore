"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { RoomAccessMode } from "@/domain/room-access";
import type { ScoringRule } from "@/domain/tournament";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import {
  draftSetScores,
  isFinalMatch,
  type MatchTableMatch,
} from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { matchInputDisplay } from "./match-input-draft";
import { MatchInputActions, MatchSetStrip } from "./match-input-layout";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { matchInputGuidance } from "./match-input-validation";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { matchScoreAdapter } from "./match-score-adapter";
import { ScoreSide } from "./match-score-controls";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";

type MatchInputRoom = {
  access: RoomAccessMode;
  code: string;
  phase: "setup" | "league" | "completed";
  realtimeKey: string;
  scoringRule: ScoringRule;
};

export function MatchInputClient({
  match,
  revision,
  room,
}: {
  match: MatchTableMatch;
  revision: number;
  room: MatchInputRoom;
}) {
  const router = useRouter();
  const recover = useCallback(() => router.refresh(), [router]);
  const initialIsFinal = isFinalMatch(match.status);
  const { fullscreenAvailable, isFullscreen, toggleFullscreen } =
    useFullscreenWakeLock();
  const roomCode = room.code;
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
  const {
    activeSetIndex,
    clearRemoteDraft,
    currentSet,
    goToSet,
    replaceWithRemote,
    sets,
  } = useMatchInputSets({
    isFinal: initialIsFinal,
    match,
    scoringRule: room.scoringRule,
  });
  const guidance = matchInputGuidance({
    currentSet,
    rule: room.scoringRule,
    sets,
  });
  const nextSetIndex = nextMatchInputSetIndex({
    activeSetIndex,
    scoringRule: room.scoringRule,
    sets,
  });
  const { isRoomCompleted, saveError, setDisplaySide, stepDisplaySide } =
    useMatchScoreSync({
      activeSetIndex,
      clearRemoteDraft,
      match,
      recover,
      realtimeKey: room.realtimeKey,
      replaceWithRemote,
      revision,
      roomCode,
      roomCompleted: room.phase === "completed",
      scorePort: matchScoreAdapter,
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
  if (isRoomCompleted || room.access === "view") {
    const readOnlySets = draftSetScores(sets);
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
        sets={readOnlySets}
        swapped={swapped}
      />
    );
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_minmax(0,1fr)_auto]">
        <MatchSetStrip
          activeSetIndex={activeSetIndex}
          onSelectSet={goToSet}
          sets={display.setCards}
        />

        <p
          className={`m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
            saveError || guidance ? "" : "invisible"
          }`}
        >
          {saveError || guidance || "안내"}
        </p>

        <section className="grid min-h-0 items-center gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={display.leftName}
            score={display.leftScore}
            onScoreChange={(score) => setDisplaySide("left", score)}
            onMinus={() => stepDisplaySide("left", -1)}
            onPlus={() => stepDisplaySide("left", 1)}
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
            onMinus={() => stepDisplaySide("right", -1)}
            onPlus={() => stepDisplaySide("right", 1)}
          />
        </section>

        <MatchInputActions
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          nextSetIndex={nextSetIndex}
          onBack={goBackToPreviousView}
          onSelectSet={goToSet}
          onSwap={() => setSwapped((current) => !current)}
          onToggleFullscreen={toggleFullscreen}
        />
      </div>
    </main>
  );
}
