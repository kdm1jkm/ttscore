import type { DraftSetScore } from "@/domain/room-scoring";
import type { ScoringRule } from "@/domain/tournament";
import type { DisplaySide } from "./match-display-side";
import { MatchScoreboardToolbar } from "./match-input-layout";
import { type ReadOnlyScore, setWinsForDisplay } from "./match-read-only-model";

type SetCard = {
  index: number;
  leftScore?: number;
  rightScore?: number;
};

export function MatchReadOnlyScreen({
  activeSetIndex,
  fullscreenAvailable = false,
  isFullscreen = false,
  leftName,
  onBack,
  onReturnToInput,
  onToggleFullscreen = () => undefined,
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
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-1.5">
        <MatchScoreboardToolbar
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={onBack}
          onReturnToInput={onReturnToInput}
          onToggleFullscreen={onToggleFullscreen}
        />

        <ReadOnlyMatchResult
          activeSetIndex={activeSetIndex}
          leftName={leftName}
          rightName={rightName}
          scoreboardScore={scoreboardScore}
          scoringRule={scoringRule}
          setCards={setCards}
          sets={sets}
          servingSide={servingSide}
          swapped={swapped}
        />
      </div>
    </main>
  );
}

function ReadOnlyMatchResult({
  activeSetIndex,
  leftName,
  rightName,
  scoreboardScore,
  scoringRule,
  setCards,
  sets,
  servingSide,
  swapped,
}: {
  activeSetIndex: number;
  leftName: string;
  rightName: string;
  scoreboardScore?: ReadOnlyScore;
  scoringRule?: ScoringRule;
  setCards: SetCard[];
  sets: DraftSetScore[];
  servingSide?: DisplaySide;
  swapped: boolean;
}) {
  const setScore = setWinsForDisplay(sets, scoringRule, swapped);
  const mainScore = scoreboardScore ?? setScore;

  return (
    <section
      aria-label={`${leftName} ${mainScore.left}, ${rightName} ${mainScore.right}`}
      className="grid min-h-0 place-items-center"
    >
      <div className="grid h-full max-h-[44rem] w-full grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-2xl border-2 border-border bg-card shadow-lg">
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_clamp(2.75rem,8vw,6rem)_minmax(0,1fr)]">
          <ReadOnlyScoreSide
            isServing={servingSide === "left"}
            name={leftName}
            score={mainScore.left}
          />
          <div className="grid min-h-0 place-items-center border-x-2 border-border bg-muted/55 py-2 text-center">
            <div className="grid place-items-center gap-2 [@media(max-height:520px)]:gap-1">
              <span className="text-[10px] font-extrabold tracking-wide text-muted-foreground sm:text-xs">
                {scoreboardScore ? `${activeSetIndex + 1}세트` : "경기"}
              </span>
              <span className="font-mono text-[clamp(28px,7vmin,56px)] font-black leading-none text-muted-foreground/55">
                :
              </span>
            </div>
          </div>
          <ReadOnlyScoreSide
            isServing={servingSide === "right"}
            name={rightName}
            score={mainScore.right}
          />
        </div>

        <div className="grid min-w-0 gap-1.5 border-t-2 border-border bg-background/70 p-1.5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-3 sm:p-2 [@media(max-height:520px)]:grid-cols-[auto_minmax(0,1fr)] [@media(max-height:520px)]:items-center [@media(max-height:520px)]:py-1">
          <div className="flex items-baseline justify-center gap-2 whitespace-nowrap rounded-lg bg-muted px-2 py-1">
            <span className="text-[11px] font-extrabold text-muted-foreground">
              세트
            </span>
            <strong className="font-mono text-lg font-black leading-none text-foreground">
              {setScore.left}:{setScore.right}
            </strong>
          </div>
          <ScoreboardSetSummary
            activeSetIndex={activeSetIndex}
            setCards={setCards}
          />
        </div>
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
      className={`relative grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] place-items-center gap-2 px-2 py-3 text-center sm:px-4 sm:py-5 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:py-2 ${
        isServing ? "bg-primary/5" : "bg-card"
      }`}
    >
      {isServing ? (
        <span className="pointer-events-none absolute left-1/2 top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-primary/35 bg-background px-1.5 py-0.5 text-[10px] font-black leading-none text-primary">
          현재 서브
        </span>
      ) : null}
      <strong
        className={`max-w-full truncate text-base font-black text-foreground sm:text-2xl [@media(max-height:520px)]:text-sm ${isServing ? "pt-3" : ""}`}
      >
        {name}
      </strong>
      <span className="self-center font-mono text-[clamp(64px,24vmin,180px)] font-black leading-none text-foreground [@media(max-height:520px)]:text-[clamp(64px,22vmin,108px)]">
        {score}
      </span>
    </div>
  );
}

function ScoreboardSetSummary({
  activeSetIndex,
  setCards,
}: {
  activeSetIndex: number;
  setCards: SetCard[];
}) {
  return (
    <ol
      aria-label="세트별 점수"
      className="flex min-w-0 list-none justify-center gap-1 overflow-x-auto p-0 sm:justify-end"
    >
      {setCards.map((set) => (
        <li
          className={`flex min-w-12 items-center justify-center gap-1 rounded-md border px-1.5 py-1 font-mono text-[11px] font-extrabold ${
            set.index === activeSetIndex
              ? "border-primary bg-accent text-foreground"
              : "border-border bg-card text-muted-foreground"
          }`}
          key={set.index}
        >
          <span className="font-sans text-[10px]">S{set.index + 1}</span>
          <span>
            {set.leftScore ?? "-"}:{set.rightScore ?? "-"}
          </span>
        </li>
      ))}
    </ol>
  );
}
