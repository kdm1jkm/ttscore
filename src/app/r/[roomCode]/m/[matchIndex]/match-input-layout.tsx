"use client";

import { Button } from "@/components/ui/button";
import { ScoreStepButtons } from "./match-score-controls";

export function MatchInputHeader({
  isFinal,
  matchFormat,
  activeSetNumber,
  setCount,
  title,
  fullscreenAvailable,
  isFullscreen,
  onToggleFullscreen,
  onBack,
}: {
  isFinal: boolean;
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
        <p className="m-0 font-mono text-[10px] font-black uppercase text-primary">
          {isFinal ? "정정" : "경기 입력"} · {matchFormat} · {activeSetNumber}/
          {setCount}
        </p>
        <h1 className="m-0 truncate text-base font-black leading-tight text-foreground sm:text-xl [@media(max-height:520px)]:text-sm">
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
  activeSetIndex,
  canSubmit,
  isFinal,
  isValidResult,
  canAdvanceToNextSet,
  onLeftMinus,
  onLeftPlus,
  onRightMinus,
  onRightPlus,
  onPreviousSet,
  onNextSet,
  onSwap,
  onBack,
}: {
  leftName: string;
  rightName: string;
  guidance: string;
  activeSetIndex: number;
  canSubmit: boolean;
  isFinal: boolean;
  isValidResult: boolean;
  canAdvanceToNextSet: boolean;
  onLeftMinus: () => void;
  onLeftPlus: () => void;
  onRightMinus: () => void;
  onRightPlus: () => void;
  onPreviousSet: () => void;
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
        className={`m-0 min-h-4 overflow-hidden text-ellipsis whitespace-nowrap text-xs font-bold text-muted-foreground [@media(max-height:520px)]:hidden ${
          guidance ? "" : "invisible"
        }`}
      >
        {guidance || "안내"}
      </p>

      <div className="grid grid-cols-4 gap-2 max-[520px]:grid-cols-2">
        <Button
          className="h-10 [@media(max-height:520px)]:h-9"
          disabled={activeSetIndex === 0}
          onClick={onPreviousSet}
          type="button"
          variant="outline"
        >
          이전 세트
        </Button>
        {isValidResult ? (
          <Button
            className="h-10 [@media(max-height:520px)]:h-9"
            disabled={!canSubmit}
            type="submit"
          >
            {isFinal ? "정정 저장" : "결과 제출"}
          </Button>
        ) : (
          <Button
            className="h-10 [@media(max-height:520px)]:h-9"
            disabled={!canAdvanceToNextSet}
            onClick={onNextSet}
            type="button"
            variant="outline"
          >
            다음 세트
          </Button>
        )}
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
  sets,
}: {
  activeSetIndex: number;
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
          <div
            className={`rounded-md border px-2 py-1.5 shadow-sm [@media(max-height:520px)]:py-1 ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : hasScore
                  ? "border-border bg-card text-foreground"
                  : "border-border bg-muted/55 text-muted-foreground"
            }`}
            key={set.index}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-black uppercase opacity-75">
                S{set.index + 1}
              </span>
              <strong className="font-mono text-sm font-black leading-none sm:text-base [@media(max-height:520px)]:text-xs">
                {hasScore ? `${set.leftScore}:${set.rightScore}` : "-:-"}
              </strong>
            </div>
          </div>
        );
      })}
    </div>
  );
}
