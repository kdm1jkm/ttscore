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
    <main className="fixed inset-0 min-w-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3">
      <div className="grid h-full min-h-0 min-w-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-1.5">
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
  const scoreKind = scoreboardScore ? "포인트" : "경기 점수";

  return (
    <section
      aria-label={`${leftName} ${mainScore.left}, ${rightName} ${mainScore.right}`}
      className="grid min-h-0 min-w-0 place-items-center"
    >
      <div className="grid h-full w-full min-w-0 max-w-full grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-2xl border-2 border-border bg-card shadow-lg">
        <div className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-2 p-2 sm:gap-3 sm:p-3 [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:p-1.5">
          <div className="grid min-w-0 grid-cols-2 gap-2">
            <ScoreboardPlayerHeader
              isServing={servingSide === "left"}
              name={leftName}
            />
            <ScoreboardPlayerHeader
              isServing={servingSide === "right"}
              name={rightName}
            />
          </div>

          <div className="grid min-h-0 items-start gap-1 [grid-template-columns:minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,0.6fr)_minmax(0,1fr)] sm:gap-2">
            <PointScoreCard
              kind={scoreKind}
              name={leftName}
              score={mainScore.left}
            />
            <SetScoreCard name={leftName} score={setScore.left} />
            <SetScoreCard name={rightName} score={setScore.right} />
            <PointScoreCard
              kind={scoreKind}
              name={rightName}
              score={mainScore.right}
            />
          </div>
        </div>

        <div className="grid min-w-0 gap-1.5 border-t-2 border-border bg-background/90 p-1.5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-3 sm:p-2 [@media(max-height:520px)]:grid-cols-[auto_minmax(0,1fr)] [@media(max-height:520px)]:items-center [@media(max-height:520px)]:py-1">
          <ScoreboardMatchMeta
            activeSetIndex={activeSetIndex}
            scoringRule={scoringRule}
          />
          <ScoreboardSetSummary
            activeSetIndex={activeSetIndex}
            setCards={setCards}
          />
        </div>
      </div>
    </section>
  );
}

function ScoreboardPlayerHeader({
  isServing,
  name,
}: {
  isServing: boolean;
  name: string;
}) {
  return (
    <div className="flex min-w-0 items-center justify-center gap-1.5 px-1 text-center sm:gap-2">
      {isServing ? (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-black leading-none text-primary sm:text-xs">
          <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
          현재 서브
        </span>
      ) : null}
      <strong className="min-w-0 truncate text-sm font-black text-foreground sm:text-xl [@media(max-height:520px)]:text-xs">
        {name}
      </strong>
    </div>
  );
}

function PointScoreCard({
  kind,
  name,
  score,
}: {
  kind: "포인트" | "경기 점수";
  name: string;
  score: number;
}) {
  return (
    <div className="relative grid h-full min-h-0 min-w-0 place-items-center overflow-hidden rounded-lg border border-line-strong bg-night px-1 text-chalk shadow-sm">
      <span className="sr-only">
        {name} {kind} {score}
      </span>
      <span
        aria-hidden="true"
        className="font-mono text-[clamp(64px,24vmin,180px)] font-black leading-none"
      >
        {score}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-chalk/15"
      />
    </div>
  );
}

function SetScoreCard({ name, score }: { name: string; score: number }) {
  return (
    <div className="relative grid h-2/3 min-h-0 min-w-0 place-items-center overflow-hidden rounded-md border border-score/65 bg-score px-0.5 text-[color-mix(in_oklch,var(--score),black_85%)] shadow-sm">
      <span className="sr-only">
        {name} 세트 {score}
      </span>
      <span
        aria-hidden="true"
        className="font-mono text-[clamp(32px,12vmin,90px)] font-black leading-none"
      >
        {score}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-night/15"
      />
    </div>
  );
}

function ScoreboardMatchMeta({
  activeSetIndex,
  scoringRule,
}: {
  activeSetIndex: number;
  scoringRule?: ScoringRule;
}) {
  return (
    <div className="flex items-center justify-center gap-1.5 whitespace-nowrap text-[10px] font-extrabold text-muted-foreground sm:text-xs">
      <strong className="text-foreground">{activeSetIndex + 1}세트</strong>
      {scoringRule ? (
        <>
          <span aria-hidden="true">·</span>
          <span>
            {scoringRule.targetPoints}점 · {scoringRule.winBy}점 차
          </span>
        </>
      ) : null}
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
