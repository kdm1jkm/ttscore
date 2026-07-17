import type { DraftSetScore } from "@/domain/room-scoring";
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
  onReturnToInput,
  onToggleFullscreen,
  rightName,
  sets,
  setCards,
  swapped,
}: {
  activeSetIndex: number;
  fullscreenAvailable?: boolean;
  isFullscreen?: boolean;
  leftName: string;
  onBack?: () => void;
  onReturnToInput?: () => void | Promise<void>;
  onToggleFullscreen?: () => void;
  rightName: string;
  sets: DraftSetScore[];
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
          onReturnToInput={onReturnToInput}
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
  sets: DraftSetScore[];
  swapped: boolean;
}) {
  const leftSets = sets.filter(
    (set) => winnerForDisplay(set, swapped) === "left",
  ).length;
  const rightSets = sets.filter(
    (set) => winnerForDisplay(set, swapped) === "right",
  ).length;

  return (
    <section className="grid min-h-0 items-center gap-3">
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

function winnerForDisplay(set: DraftSetScore, swapped: boolean) {
  const winner =
    set.winner ??
    (set.playerAScore !== undefined && set.playerBScore !== undefined
      ? set.playerAScore > set.playerBScore
        ? "A"
        : set.playerBScore > set.playerAScore
          ? "B"
          : undefined
      : undefined);
  if (!winner) return undefined;
  return (winner === "A") !== swapped ? "left" : "right";
}

function ReadOnlyScoreSide({ name, sets }: { name: string; sets: number }) {
  return (
    <div className="grid min-w-0 gap-2 rounded-lg border border-border bg-card p-3 text-center">
      <strong className="truncate text-lg font-extrabold text-foreground sm:text-xl">
        {name}
      </strong>
      <span className="font-mono text-[clamp(48px,18vmin,124px)] font-black leading-none text-foreground">
        {sets}
      </span>
    </div>
  );
}
