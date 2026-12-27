import type { ScoringRule } from "@ttscore/domain/match/types";
import type { ReactNode } from "react";
import { HandicapLabel } from "../../_room/handicap-label";

export type ScoreboardSetCard = {
  hasResult?: boolean;
  index: number;
  leftScore?: number;
  rightScore?: number;
  resultLabel?: string;
};

export const scoreboardPointCardClassName =
  "grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-lg px-1 text-foreground";

export function MatchScoreGrid({
  leftHeader,
  leftPoint,
  leftSet,
  rightHeader,
  rightPoint,
  rightSet,
}: {
  leftHeader: ReactNode;
  leftPoint: ReactNode;
  leftSet?: ReactNode;
  rightHeader: ReactNode;
  rightPoint: ReactNode;
  rightSet?: ReactNode;
}) {
  const showSetCards = leftSet !== undefined || rightSet !== undefined;

  return (
    <div className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-2 not-in-[.score-input-panel]:sm:gap-3">
      <div className="grid min-w-0 grid-cols-2 gap-2 border-b border-border pb-2 not-in-[.score-input-panel]:sm:pb-3">
        {leftHeader}
        {rightHeader}
      </div>
      <div
        className={`grid min-h-0 gap-1 not-in-[.score-input-panel]:sm:gap-2 ${
          showSetCards
            ? "items-start [grid-template-columns:minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,0.6fr)_minmax(0,1fr)]"
            : "grid-cols-2 items-stretch"
        }`}
      >
        {leftPoint}
        {leftSet}
        {rightSet}
        {rightPoint}
      </div>
    </div>
  );
}

export function ScoreboardPlayerHeader({
  handicap,
  isServing,
  name,
}: {
  handicap?: number;
  isServing: boolean;
  name: string;
}) {
  return (
    <div className="flex min-w-0 flex-col px-1 text-center">
      <div className="flex min-w-0 items-baseline justify-center gap-1">
        <strong className="truncate text-sm font-medium text-foreground not-in-[.score-input-panel]:sm:text-xl not-in-[.score-input-panel]:[@media(max-height:520px)]:text-xs">
          {name}
        </strong>
        <HandicapLabel
          className="shrink-0 font-mono text-xs font-medium text-muted-foreground not-in-[.score-input-panel]:sm:text-sm"
          value={handicap}
        />
      </div>
      <span
        aria-hidden={!isServing}
        className="text-xs text-muted-foreground aria-hidden:invisible"
      >
        서브
      </span>
    </div>
  );
}

export function ReadOnlyPointScoreCard({
  kind,
  name,
  score,
}: {
  kind: "포인트" | "경기 점수";
  name: string;
  score: number;
}) {
  return (
    <div
      className={`${scoreboardPointCardClassName} h-full border border-line-strong`}
    >
      <span className="sr-only">
        {name} {kind} {score}
      </span>
      <span
        aria-hidden="true"
        className="font-mono text-[clamp(64px,24vmin,180px)] font-bold leading-none"
      >
        {score}
      </span>
    </div>
  );
}

export function ScoreboardSetScoreCard({
  name,
  score,
  variant = "read-only",
}: {
  name: string;
  score: number;
  variant?: "editable" | "read-only";
}) {
  return (
    <div
      className={`grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-lg border border-border px-1 text-foreground ${
        variant === "editable" ? "h-14" : "h-2/3"
      }`}
    >
      <span className="sr-only">
        {name} 세트 {score}
      </span>
      <span
        aria-hidden="true"
        className={`font-mono font-bold leading-none ${
          variant === "editable" ? "text-3xl" : "text-[clamp(32px,12vmin,90px)]"
        }`}
      >
        {score}
      </span>
    </div>
  );
}

export function ScoreboardMatchMeta({
  activeSetIndex,
  scoringRule,
}: {
  activeSetIndex: number;
  scoringRule?: ScoringRule;
}) {
  return (
    <div className="flex items-center justify-center gap-2 whitespace-nowrap px-2 py-2 text-xs font-medium text-muted-foreground sm:text-sm [@media(max-height:520px)]:py-1">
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

export function ScoreboardSetSummary({
  activeSetIndex,
  setCards,
}: {
  activeSetIndex: number;
  setCards: ScoreboardSetCard[];
}) {
  return (
    <ol
      aria-label="세트별 점수"
      className="flex min-w-0 list-none justify-center gap-2 overflow-x-auto p-0 sm:justify-end"
    >
      {setCards.map((set) => (
        <li
          className={`flex min-h-10 min-w-12 items-center justify-center gap-1 border-b-2 px-2 py-1 font-mono text-xs font-medium ${
            set.index === activeSetIndex
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground"
          }`}
          key={set.index}
        >
          <span className="font-sans text-[11px]">S{set.index + 1}</span>
          <span>
            {set.resultLabel ??
              `${set.leftScore ?? "-"}:${set.rightScore ?? "-"}`}
          </span>
        </li>
      ))}
    </ol>
  );
}
