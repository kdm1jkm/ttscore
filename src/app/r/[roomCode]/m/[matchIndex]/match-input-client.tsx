"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomAccessMode } from "@/domain/room-access";
import type { ScoringRule } from "@/domain/tournament";
import { useScoreboardFullscreen } from "@/lib/use-scoreboard-fullscreen";
import {
  isFinalMatch,
  type MatchTableMatch,
} from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { matchInputDisplay } from "./match-input-draft";
import { MatchInputActions, MatchSetStrip } from "./match-input-layout";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { matchInputGuidance } from "./match-input-validation";
import { scoreboardPointScore } from "./match-read-only-model";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { matchScoreAdapter } from "./match-score-adapter";
import { ScoreSide, ServerSwapButton } from "./match-score-controls";
import { matchServeDisplay } from "./match-serve-display";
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
  const [viewMode, setViewMode] = useState<"input" | "scoreboard">("input");
  const initialIsFinal = isFinalMatch(match.status);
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
  const serverInitializationRef = useRef("");
  const {
    ensureServer,
    isRoomCompleted,
    saveError,
    serverPending,
    setDisplaySide,
    stepDisplaySide,
    swapServer,
  } = useMatchScoreSync({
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

  useEffect(() => {
    const initializationKey = `${match.id}:${activeSetIndex}`;
    if (
      room.access !== "edit" ||
      isRoomCompleted ||
      initialIsFinal ||
      currentSet.initialServer ||
      serverPending ||
      serverInitializationRef.current === initializationKey
    ) {
      return;
    }

    serverInitializationRef.current = initializationKey;
    ensureServer();
  }, [
    activeSetIndex,
    currentSet.initialServer,
    ensureServer,
    initialIsFinal,
    isRoomCompleted,
    match.id,
    room.access,
    serverPending,
  ]);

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
  const scoreboardActive =
    viewMode === "scoreboard" && !isRoomCompleted && room.access !== "view";
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useScoreboardFullscreen(scoreboardActive);

  function goBackToPreviousView() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }

    router.push(roomHref(roomCode));
  }

  async function returnToInput() {
    await exitFullscreen();
    setViewMode("input");
  }

  const display = matchInputDisplay({
    currentSet,
    match,
    scoringRule: room.scoringRule,
    sets,
    swapped,
  });
  const scoreboardScore = scoreboardPointScore(sets[activeSetIndex], swapped);
  const serveDisplay =
    !initialIsFinal && !isRoomCompleted
      ? matchServeDisplay({
          currentSet,
          match,
          scoringRule: room.scoringRule,
          swapped,
        })
      : null;
  const statusMessage =
    saveError ||
    guidance ||
    (serverPending ? "서브 정보를 준비하고 있습니다." : "");
  if (isRoomCompleted || room.access === "view") {
    return (
      <MatchReadOnlyScreen
        activeSetIndex={activeSetIndex}
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        leftName={display.leftName}
        onBack={goBackToPreviousView}
        onToggleFullscreen={toggleFullscreen}
        rightName={display.rightName}
        scoringRule={room.scoringRule}
        setCards={display.setCards}
        sets={sets}
        servingSide={serveDisplay?.side}
        swapped={swapped}
      />
    );
  }

  if (scoreboardActive) {
    return (
      <MatchReadOnlyScreen
        activeSetIndex={activeSetIndex}
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        leftName={display.leftName}
        onReturnToInput={returnToInput}
        onToggleFullscreen={toggleFullscreen}
        rightName={display.rightName}
        scoreboardScore={scoreboardScore}
        scoringRule={room.scoringRule}
        setCards={display.setCards}
        sets={sets}
        servingSide={serveDisplay?.side}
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
          onShowScoreboard={() => setViewMode("scoreboard")}
          sets={display.setCards}
        />

        <p
          className={`m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
            statusMessage ? "" : "invisible"
          }`}
        >
          {statusMessage || "안내"}
        </p>

        <section className="grid min-h-0 items-center gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={display.leftName}
            score={display.leftScore}
            onScoreChange={(score) => setDisplaySide("left", score)}
            onMinus={() => stepDisplaySide("left", -1)}
            onPlus={() => stepDisplaySide("left", 1)}
            serving={serveDisplay?.side === "left"}
          />
          <div className="grid min-w-[5.5rem] place-items-center gap-1">
            <span className="font-mono text-[clamp(22px,5vmin,44px)] font-black text-muted-foreground/45">
              :
            </span>
            {serveDisplay ? (
              <ServerSwapButton disabled={serverPending} onClick={swapServer} />
            ) : null}
          </div>
          <ScoreSide
            label={display.rightName}
            score={display.rightScore}
            onScoreChange={(score) => setDisplaySide("right", score)}
            onMinus={() => stepDisplaySide("right", -1)}
            onPlus={() => stepDisplaySide("right", 1)}
            serving={serveDisplay?.side === "right"}
          />
        </section>

        <MatchInputActions
          nextSetIndex={nextSetIndex}
          onBack={goBackToPreviousView}
          onSelectSet={goToSet}
          onSwap={() => setSwapped((current) => !current)}
        />
      </div>
    </main>
  );
}
