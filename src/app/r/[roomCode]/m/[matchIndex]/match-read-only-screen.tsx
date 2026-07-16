import type { SetScore } from "@/domain/tournament";
import { displayScore } from "./match-display-side";
import { MatchSetStrip } from "./match-input-layout";

type SetCard = {
  index: number;
  leftScore?: number;
  rightScore?: number;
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

function ReadOnlyMatchResult({
  leftName,
  rightName,
  sets,
  swapped,
}: {
  leftName: string;
  rightName: string;
  sets: SetScore[];
  swapped: boolean;
}) {
  const leftSets = sets.filter(
    (set) =>
      (displayScore(set, swapped, "left") ?? 0) >
      (displayScore(set, swapped, "right") ?? 0),
  ).length;
  const rightSets = sets.filter(
    (set) =>
      (displayScore(set, swapped, "right") ?? 0) >
      (displayScore(set, swapped, "left") ?? 0),
  ).length;

  return (
    <section className="grid min-h-0 items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <ReadOnlyScoreSide name={leftName} sets={leftSets} />
        <span className="font-mono text-3xl font-black text-muted-foreground/45">
          :
        </span>
        <ReadOnlyScoreSide name={rightName} sets={rightSets} />
      </div>
    </section>
  );
}

function ReadOnlyScoreSide({ name, sets }: { name: string; sets: number }) {
  return (
    <div className="grid min-w-0 gap-2 rounded-lg border border-border bg-background p-3 text-center shadow-inner">
      <strong className="truncate text-lg font-extrabold text-foreground sm:text-xl">
        {name}
      </strong>
      <span className="font-mono text-[clamp(48px,18vmin,124px)] font-black leading-none text-foreground">
        {sets}
      </span>
    </div>
  );
}
