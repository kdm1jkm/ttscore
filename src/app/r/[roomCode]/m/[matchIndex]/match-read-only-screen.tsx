"use client";

import type { SetScore } from "@/server/tournament";
import { MatchSetStrip } from "./match-input-layout";
import { ReadOnlyMatchResult } from "./match-read-only-result";

type SetCard = {
  index: number;
  leftScore: number;
  rightScore: number;
};

export function MatchReadOnlyScreen({
  activeSetIndex,
  fullscreenAvailable,
  isFullscreen,
  leftName,
  onBack,
  onToggleFullscreen,
  rightName,
  sets,
  setCards,
  swapped,
}: {
  activeSetIndex: number;
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  leftName: string;
  onBack: () => void;
  onToggleFullscreen: () => void;
  rightName: string;
  sets: SetScore[];
  setCards: SetCard[];
  swapped: boolean;
}) {
  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <MatchSetStrip
          activeSetIndex={activeSetIndex}
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={onBack}
          onToggleFullscreen={onToggleFullscreen}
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
