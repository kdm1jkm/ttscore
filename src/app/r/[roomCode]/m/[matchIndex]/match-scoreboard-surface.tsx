import type { ReactNode } from "react";
import type { ScoringRule } from "../../../../../domain/match/types.ts";

export type ScoreboardSetCard = {
  index: number;
  leftScore?: number;
  rightScore?: number;
};

export const scoreboardPointCardClassName =
  "grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-lg border border-border bg-card px-1 text-foreground shadow-sm";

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
  leftSet: ReactNode;
  rightHeader: ReactNode;
  rightPoint: ReactNode;
  rightSet: ReactNode;
}) {
  return (
    <div className="grid min-h-0 min-w-0 gap-2 sm:gap-3">
      <div className="grid min-w-0 grid-cols-2 gap-2">
        {leftHeader}
        {rightHeader}
      </div>
      <div className="grid min-h-0 items-start gap-1 [grid-template-columns:minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,0.6fr)_minmax(0,1fr)] sm:gap-2">
        {leftPoint}
        {leftSet}
        {rightSet}
        {rightPoint}
      </div>
    </div>
  );
}

export function ScoreboardPlayerHeader({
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
    <div className={`${scoreboardPointCardClassName} h-full`}>
      <span className="sr-only">
        {name} {kind} {score}
      </span>
      <span
        aria-hidden="true"
        className="font-mono text-[clamp(64px,24vmin,180px)] font-black leading-none"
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
      className={`grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-md border border-border bg-muted/55 px-0.5 text-foreground shadow-sm ${
        variant === "editable" ? "h-[clamp(4rem,16vmin,7.25rem)]" : "h-2/3"
      }`}
    >
      <span className="sr-only">
        {name} 세트 {score}
      </span>
      <span
        aria-hidden="true"
        className="font-mono text-[clamp(32px,12vmin,90px)] font-black leading-none"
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
    <div className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-muted px-2 py-1.5 text-xs font-extrabold text-muted-foreground sm:text-sm [@media(max-height:520px)]:py-1">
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
      className="flex min-w-0 list-none justify-center gap-1.5 overflow-x-auto p-0 sm:justify-end"
    >
      {setCards.map((set) => (
        <li
          className={`flex min-h-9 min-w-12 items-center justify-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-extrabold ${
            set.index === activeSetIndex
              ? "border-primary bg-accent text-foreground"
              : "border-border bg-card text-muted-foreground"
          }`}
          key={set.index}
        >
          <span className="font-sans text-[11px]">S{set.index + 1}</span>
          <span>
            {set.leftScore ?? "-"}:{set.rightScore ?? "-"}
          </span>
        </li>
      ))}
    </ol>
  );
}
