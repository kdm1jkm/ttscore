"use client";

import { Button } from "@/components/ui/button";
import { ScoreStepButtons } from "./match-score-controls";

export function MatchInputHeader({
  modeLabel,
  matchFormat,
  activeSetNumber,
  setCount,
  title,
  fullscreenAvailable,
  isFullscreen,
  onToggleFullscreen,
  onBack,
}: {
  modeLabel: string;
  matchFormat: string;
  activeSetNumber: number;
  setCount: number;
  title: string;
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack: () => void;
}) {
  return (
    <header className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground shadow-sm [@media(max-height:520px)]:py-1.5">
      <div className="min-w-0">
        <p className="m-0 font-mono text-[11px] font-extrabold uppercase text-primary">
          {modeLabel} · {matchFormat} · {activeSetNumber}/{setCount}
        </p>
        <h1 className="m-0 truncate text-[17px] font-extrabold leading-tight text-foreground sm:text-[22px] [@media(max-height:520px)]:text-sm">
          {title}
        </h1>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          disabled={!fullscreenAvailable}
          onClick={onToggleFullscreen}
          size="sm"
          type="button"
          variant="outline"
        >
          {isFullscreen ? "전체해제" : "전체화면"}
        </Button>
        <Button onClick={onBack} size="sm" type="button" variant="outline">
          돌아가기
        </Button>
      </div>
    </header>
  );
}

export function MatchInputFooter({
  leftName,
  rightName,
  guidance,
  canAdvanceToNextSet,
  onLeftMinus,
  onLeftPlus,
  onRightMinus,
  onRightPlus,
  onNextSet,
  onSwap,
  onBack,
}: {
  leftName: string;
  rightName: string;
  guidance: string;
  canAdvanceToNextSet: boolean;
  onLeftMinus: () => void;
  onLeftPlus: () => void;
  onRightMinus: () => void;
  onRightPlus: () => void;
  onNextSet: () => void;
  onSwap: () => void;
  onBack: () => void;
}) {
  return (
    <footer className="grid min-h-0 gap-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2">
        <ScoreStepButtons
          label={leftName}
          onMinus={onLeftMinus}
          onPlus={onLeftPlus}
        />
        <span className="w-3" aria-hidden="true" />
        <ScoreStepButtons
          label={rightName}
          onMinus={onRightMinus}
          onPlus={onRightPlus}
        />
      </div>

      <p
        className={`m-0 min-h-4 overflow-hidden text-ellipsis whitespace-nowrap text-[13px] font-bold text-muted-foreground [@media(max-height:520px)]:hidden ${
          guidance ? "" : "invisible"
        }`}
      >
        {guidance || "안내"}
      </p>

      <div className="grid grid-cols-3 gap-2 max-[520px]:grid-cols-1">
        <Button
          className="h-10 [@media(max-height:520px)]:h-9"
          disabled={!canAdvanceToNextSet}
          onClick={onNextSet}
          type="button"
          variant="outline"
        >
          다음 세트
        </Button>
        <Button
          className="h-10 [@media(max-height:520px)]:h-9"
          onClick={onSwap}
          type="button"
          variant="outline"
        >
          좌우 교체
        </Button>
        <Button
          className="h-10 [@media(max-height:520px)]:h-9"
          onClick={onBack}
          type="button"
          variant="outline"
        >
          돌아가기
        </Button>
      </div>
    </footer>
  );
}

export function MatchSetStrip({
  activeSetIndex,
  onSelectSet,
  sets,
}: {
  activeSetIndex: number;
  onSelectSet?: (index: number) => void;
  sets: Array<{
    index: number;
    leftScore?: number;
    rightScore?: number;
  }>;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 min-[560px]:grid-cols-5">
      {sets.map((set) => {
        const active = set.index === activeSetIndex;
        const hasScore =
          typeof set.leftScore === "number" &&
          typeof set.rightScore === "number";

        return (
          <button
            aria-pressed={active}
            className={`rounded-md border px-2 py-1.5 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 [@media(max-height:520px)]:py-1 ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : hasScore
                  ? "border-border bg-card text-foreground enabled:hover:border-primary/35 enabled:hover:bg-accent"
                  : "border-border bg-muted/55 text-muted-foreground enabled:hover:border-primary/30 enabled:hover:bg-accent"
            }`}
            disabled={!onSelectSet}
            key={set.index}
            onClick={() => onSelectSet?.(set.index)}
            type="button"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-extrabold uppercase opacity-75">
                S{set.index + 1}
              </span>
              <strong className="font-mono text-[15px] font-extrabold leading-none sm:text-base [@media(max-height:520px)]:text-xs">
                {hasScore ? `${set.leftScore}:${set.rightScore}` : "-:-"}
              </strong>
            </div>
          </button>
        );
      })}
    </div>
  );
}
