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
  summary,
  targetPoints,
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
  summary: string;
  targetPoints: number;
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
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 shadow-sm [@media(max-height:520px)]:py-1.5">
        <p className="m-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[11px] font-black text-muted-foreground">
          {summary}
        </p>
        <span className="font-mono text-[11px] font-black text-primary">
          {targetPoints}점
        </span>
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
