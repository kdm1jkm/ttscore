"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScoreStepButtons } from "./match-score-controls";

export function MatchInputGuidance({ guidance }: { guidance: string }) {
  return (
    <p
      className={`m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs ${
        guidance ? "" : "invisible"
      }`}
    >
      {guidance || "안내"}
    </p>
  );
}

export function MatchInputFooter({
  leftName,
  rightName,
  onLeftMinus,
  onLeftPlus,
  onRightMinus,
  onRightPlus,
  onSwap,
  onBack,
}: {
  leftName: string;
  rightName: string;
  onLeftMinus: () => void;
  onLeftPlus: () => void;
  onRightMinus: () => void;
  onRightPlus: () => void;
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

      <div className="grid grid-cols-2 gap-2">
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
  fullscreenAvailable,
  isFullscreen,
  onToggleFullscreen,
  onSelectSet,
  sets,
}: {
  activeSetIndex: number;
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSelectSet?: (index: number) => void;
  sets: Array<{
    index: number;
    leftScore?: number;
    rightScore?: number;
  }>;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5">
      <div className="grid min-w-0 grid-cols-3 gap-1 min-[560px]:grid-cols-5">
        {sets.map((set) => {
          const active = set.index === activeSetIndex;
          const hasScore =
            typeof set.leftScore === "number" &&
            typeof set.rightScore === "number";

          return (
            <button
              aria-pressed={active}
              className={`rounded-md border px-1.5 py-1 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 ${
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
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[10px] font-extrabold uppercase opacity-75">
                  S{set.index + 1}
                </span>
                <strong className="font-mono text-[13px] font-extrabold leading-none [@media(max-height:520px)]:text-xs">
                  {hasScore ? `${set.leftScore}:${set.rightScore}` : "-:-"}
                </strong>
              </div>
            </button>
          );
        })}
      </div>
      <Button
        aria-label={isFullscreen ? "전체화면 해제" : "전체화면"}
        className="shrink-0"
        disabled={!fullscreenAvailable}
        onClick={onToggleFullscreen}
        size="icon-sm"
        title={isFullscreen ? "전체화면 해제" : "전체화면"}
        type="button"
        variant="outline"
      >
        {isFullscreen ? <Minimize2 /> : <Maximize2 />}
      </Button>
    </div>
  );
}
