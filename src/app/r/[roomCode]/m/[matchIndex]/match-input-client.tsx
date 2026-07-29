"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MatchInputClientAppearance } from "@/components/ui/app/r/[roomCode]/m/[matchIndex]/match-input-client";
import type { RoomSnapshot } from "../../../../../domain/room/types.ts";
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
    <MatchInputClientAppearance as="main" part="main">
      <MatchInputClientAppearance as="div" part="div1">
        <MatchInputClientAppearance as="div" part="div2">
          <MatchInputClientAppearance as="div" part="div3">
            <MatchInputToolbar onBack={goBackToPreviousView} />
            <MatchSetStrip
              activeSetIndex={activeSetIndex}
              onSelectSet={goToSet}
              sets={display.setCards}
            />

            <MatchInputClientAppearance
              as="p"
              aria-live="polite"
              part={["status", !statusMessage && "statusHidden"]}
            >
              {statusMessage || "안내"}
            </MatchInputClientAppearance>
          </MatchInputClientAppearance>

          <MatchInputClientAppearance as="section" part="section">
            <ScoreSide
              label={display.leftName}
              score={display.leftScore}
              onScoreChange={(score) => setDisplaySide("left", score)}
              onMinus={() => stepDisplaySide("left", -1)}
              onPlus={() => stepDisplaySide("left", 1)}
              serving={serveDisplay?.side === "left"}
            />
            <MatchInputClientAppearance as="div" part="div4">
              <MatchInputClientAppearance as="span" part="span">
                :
              </MatchInputClientAppearance>
            </MatchInputClientAppearance>
            <ScoreSide
              label={display.rightName}
              score={display.rightScore}
              onScoreChange={(score) => setDisplaySide("right", score)}
              onMinus={() => stepDisplaySide("right", -1)}
              onPlus={() => stepDisplaySide("right", 1)}
              serving={serveDisplay?.side === "right"}
            />
          </MatchInputClientAppearance>

          <MatchInputClientAppearance as="div" part="div5">
            <MatchInputActions
              nextSetIndex={nextSetIndex}
              onSelectSet={goToSet}
              onServerSwap={serveDisplay ? swapServer : undefined}
              onShowScoreboard={() => setViewMode("scoreboard")}
              onSwap={() => setSwapped((current) => !current)}
              serverSwapDisabled={serverPending}
            />
          </MatchInputClientAppearance>
        </MatchInputClientAppearance>
      </MatchInputClientAppearance>
    </MatchInputClientAppearance>
  );
}
