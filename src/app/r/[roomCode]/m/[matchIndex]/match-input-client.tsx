"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { RoomSnapshot } from "@/domain/room-types";
import { useScoreboardFullscreen } from "@/lib/use-scoreboard-fullscreen";
import {
  isFinalMatch,
  type MatchTableMatch,
} from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { matchInputDisplay } from "./match-input-draft";
import {
  MatchInputActions,
  MatchInputToolbar,
  MatchSetStrip,
} from "./match-input-layout";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { matchInputGuidance } from "./match-input-validation";
import { scoreboardPointScore } from "./match-read-only-model";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { matchScoreAdapter } from "./match-score-adapter";
import { ScoreSide } from "./match-score-controls";
import { matchServeDisplay } from "./match-serve-display";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";

type MatchInputRoom = Pick<
  RoomSnapshot["room"],
  "access" | "code" | "phase" | "scoringRule"
>;

export function MatchInputClient({
  match,
  room,
}: {
  match: MatchTableMatch;
  room: MatchInputRoom;
}) {
  const router = useRouter();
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
    currentSet,
    clearRemoteDraft,
    match,
    replaceWithRemote,
    optimisticEnabled: room.access === "edit" && !initialIsFinal,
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
  const readOnlyScoreboardScore =
    room.access === "view" && !isRoomCompleted && !initialIsFinal
      ? scoreboardScore
      : undefined;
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
        scoreboardScore={readOnlyScoreboardScore}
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
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3 lg:p-5">
      <div className="mx-auto grid h-full min-h-0 w-full gap-2 [grid-template-rows:auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-1.5 lg:max-w-6xl lg:rounded-3xl lg:border lg:border-border lg:bg-card/45 lg:p-4 lg:shadow-sm">
        <MatchInputToolbar
          onBack={goBackToPreviousView}
          onShowScoreboard={() => setViewMode("scoreboard")}
        />
        <div className="grid min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)_auto] [@media(max-height:520px)]:gap-1.5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-3">
          <div className="grid gap-2 lg:rounded-2xl lg:border lg:border-border lg:bg-background/75 lg:p-3">
            <MatchSetStrip
              activeSetIndex={activeSetIndex}
              onSelectSet={goToSet}
              sets={display.setCards}
            />

            <p
              aria-live="polite"
              className={`m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
                statusMessage ? "" : "invisible"
              }`}
            >
              {statusMessage || "안내"}
            </p>
          </div>

          <section className="grid min-h-0 items-center gap-1.5 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3 lg:rounded-2xl lg:border lg:border-border lg:bg-background/75 lg:p-4">
            <ScoreSide
              label={display.leftName}
              score={display.leftScore}
              onScoreChange={(score) => setDisplaySide("left", score)}
              onMinus={() => stepDisplaySide("left", -1)}
              onPlus={() => stepDisplaySide("left", 1)}
              serving={serveDisplay?.side === "left"}
            />
            <div className="grid place-items-center">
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
              serving={serveDisplay?.side === "right"}
            />
          </section>

          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:min-h-0 lg:items-end lg:rounded-2xl lg:border lg:border-border lg:bg-background/75 lg:p-3">
            <MatchInputActions
              nextSetIndex={nextSetIndex}
              onBack={goBackToPreviousView}
              onSelectSet={goToSet}
              onServerSwap={serveDisplay ? swapServer : undefined}
              onSwap={() => setSwapped((current) => !current)}
              serverSwapDisabled={serverPending}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
