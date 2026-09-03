"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { RoomSnapshot } from "../../../../../domain/room/types.ts";
import {
  isFinalMatch,
  type MatchTableMatch,
} from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { MatchEditableScoreboard } from "./match-editable-scoreboard";
import { matchInputDisplay } from "./match-input-draft";
import {
  MatchInputActions,
  MatchInputToolbar,
  MatchSetStrip,
} from "./match-input-layout";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { matchInputGuidance } from "./match-input-validation";
import {
  scoreboardPointScore,
  setWinsForDisplay,
} from "./match-read-only-model";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { matchScoreAdapter } from "./match-score-adapter";
import { matchServeDisplay } from "./match-serve-display";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";
import { useScoreboardFullscreen } from "./use-scoreboard-fullscreen.ts";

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
  const setScore = setWinsForDisplay(sets, room.scoringRule, swapped);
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
  const readOnlyScreenProps = {
    activeSetIndex,
    fullscreenAvailable,
    isFullscreen,
    leftName: display.leftName,
    onToggleFullscreen: toggleFullscreen,
    rightName: display.rightName,
    scoringRule: room.scoringRule,
    setCards: display.setCards,
    sets,
    servingSide: serveDisplay?.side,
    swapped,
  };

  if (isRoomCompleted || room.access === "view") {
    return (
      <MatchReadOnlyScreen
        {...readOnlyScreenProps}
        onBack={goBackToPreviousView}
        scoreboardScore={readOnlyScoreboardScore}
      />
    );
  }

  if (scoreboardActive) {
    return (
      <MatchReadOnlyScreen
        {...readOnlyScreenProps}
        onReturnToInput={returnToInput}
        scoreboardScore={scoreboardScore}
      />
    );
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3 lg:p-5">
      <div className="mx-auto h-full min-h-0 w-full rounded-2xl border border-border bg-card/45 p-2 shadow-sm lg:max-w-6xl lg:rounded-3xl lg:p-4">
        <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)_auto] [@media(max-height:520px)]:gap-1.5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-3">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 rounded-xl border border-border bg-background/75 p-2 lg:rounded-2xl lg:p-3">
            <MatchInputToolbar onBack={goBackToPreviousView} />
            <MatchSetStrip
              activeSetIndex={activeSetIndex}
              onSelectSet={goToSet}
              sets={display.setCards}
            />

            <p
              aria-live="polite"
              className={`col-span-2 m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
                statusMessage ? "" : "invisible"
              }`}
            >
              {statusMessage || "안내"}
            </p>
          </div>

          <MatchEditableScoreboard
            activeSetIndex={activeSetIndex}
            leftName={display.leftName}
            leftScore={display.leftScore}
            leftSetScore={setScore.left}
            onScoreChange={setDisplaySide}
            onStep={stepDisplaySide}
            rightName={display.rightName}
            rightScore={display.rightScore}
            rightSetScore={setScore.right}
            scoringRule={room.scoringRule}
            servingSide={serveDisplay?.side}
          />

          <div className="rounded-xl border border-border bg-background/75 p-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:min-h-0 lg:items-end lg:rounded-2xl lg:p-3">
            <MatchInputActions
              nextSetIndex={nextSetIndex}
              onSelectSet={goToSet}
              onServerSwap={serveDisplay ? swapServer : undefined}
              onShowScoreboard={() => setViewMode("scoreboard")}
              onSwap={() => setSwapped((current) => !current)}
              serverSwapDisabled={serverPending}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
