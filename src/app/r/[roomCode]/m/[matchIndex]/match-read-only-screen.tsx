import type { DraftSetScore } from "@/domain/room-scoring";
import type { ScoringRule } from "@/domain/tournament";
import type { DisplaySide } from "./match-display-side";
import { MatchSetStrip } from "./match-input-layout";
import { type ReadOnlyScore, setWinsForDisplay } from "./match-read-only-model";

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
  scoreboardScore,
  scoringRule,
  sets,
  setCards,
  servingSide,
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
  scoreboardScore?: ReadOnlyScore;
  scoringRule?: ScoringRule;
  sets: DraftSetScore[];
  setCards: SetCard[];
  servingSide?: DisplaySide;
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
          scoreboardScore={scoreboardScore}
          scoringRule={scoringRule}
          sets={sets}
          servingSide={servingSide}
          swapped={swapped}
        />
      </div>
    </main>
  );
}

function ReadOnlyMatchResult({
  leftName,
  rightName,
  scoreboardScore,
  scoringRule,
  sets,
  servingSide,
  swapped,
}: {
  leftName: string;
  rightName: string;
  scoreboardScore?: ReadOnlyScore;
  scoringRule?: ScoringRule;
  sets: DraftSetScore[];
  servingSide?: DisplaySide;
  swapped: boolean;
}) {
  const score =
    scoreboardScore ?? setWinsForDisplay(sets, scoringRule, swapped);

  return (
    <section className="grid min-h-0 items-center gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <ReadOnlyScoreSide
          isServing={servingSide === "left"}
          name={leftName}
          score={score.left}
        />
        <span className="font-mono text-3xl font-black text-muted-foreground/45">
          :
        </span>
        <ReadOnlyScoreSide
          isServing={servingSide === "right"}
          name={rightName}
          score={score.right}
        />
      </div>
    </section>
  );
}

function ReadOnlyScoreSide({
  isServing,
  name,
  score,
}: {
  isServing: boolean;
  name: string;
  score: number;
}) {
  return (
    <div
      className={`relative grid min-w-0 gap-2 rounded-lg border p-3 text-center ${
        isServing
          ? "border-primary/65 bg-primary/5 shadow-md"
          : "border-border bg-card"
      }`}
    >
      {isServing ? (
        <span className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-primary/35 bg-background px-1.5 py-0.5 text-[10px] font-black leading-none text-primary">
          현재 서브
        </span>
      ) : null}
      <div className="flex min-w-0 items-center justify-center gap-1.5">
        <strong className="min-w-0 truncate text-lg font-extrabold text-foreground sm:text-xl">
          {name}
        </strong>
      </div>
      <span className="font-mono text-[clamp(48px,18vmin,124px)] font-black leading-none text-foreground">
        {score}
      </span>
    </div>
  );
}
