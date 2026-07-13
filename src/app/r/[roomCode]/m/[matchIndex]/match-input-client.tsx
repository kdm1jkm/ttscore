"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import {
  type HandicapFormula,
  matchStartingSetScore,
  memberSkillLevelsById,
} from "@/server/room-handicap";
import type { MemberSnapshot } from "@/server/room-types";
import type { ScoringRule } from "@/server/tournament";
import { isFinalMatch, type MatchTableMatch } from "../../room-match-utils";
import { roomHref } from "../../room-tabs";
import { matchInputDisplay } from "./match-input-draft";
import {
  MatchInputFooter,
  MatchInputGuidance,
  MatchSetStrip,
} from "./match-input-layout";
import { matchInputGuidance } from "./match-input-validation";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { matchScoreAdapter } from "./match-score-adapter";
import { ScoreSide } from "./match-score-controls";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";

type MatchInputRoom = {
  code: string;
  handicapEnabled: boolean;
  handicapFormula: HandicapFormula;
  isCompleted: boolean;
  maxHandicap: number;
  scoringRule: ScoringRule;
};

export function MatchInputClient({
  match,
  members,
  revision,
  room,
}: {
  match: MatchTableMatch;
  members: MemberSnapshot[];
  revision: number;
  room: MatchInputRoom;
}) {
  const router = useRouter();
  const isRoomCompleted = room.isCompleted;
  const isFinal = isFinalMatch(match.status);
  const { fullscreenAvailable, isFullscreen, toggleFullscreen } =
    useFullscreenWakeLock();
  const roomCode = room.code;
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
  const startingSetScore = useMemo(
    () =>
      matchStartingSetScore({
        match,
        settings: {
          enabled: room.handicapEnabled,
          formula: room.handicapFormula,
          maxHandicap: room.maxHandicap,
        },
        skillLevelsById: memberSkillLevelsById(members),
      }),
    [
      match,
      members,
      room.handicapEnabled,
      room.handicapFormula,
      room.maxHandicap,
    ],
  );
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
    startingSetScore,
  });
  const guidance = useMemo(
    () =>
      matchInputGuidance({
        currentSet,
        rule: room.scoringRule,
        sets,
      }),
    [currentSet, room.scoringRule, sets],
  );
  const { saveError, setDisplaySide, stepDisplaySide } = useMatchScoreSync({
    activeSetIndex,
    clearRemoteDraft,
    matchId: match.id,
    refresh: () => router.refresh(),
    replaceWithRemote,
    revision,
    roomCode,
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

        <MatchInputGuidance guidance={saveError || guidance} />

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
