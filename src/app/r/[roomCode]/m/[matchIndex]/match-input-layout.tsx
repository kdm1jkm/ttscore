import {
  ArrowLeftRight,
  CornerUpLeft,
  Maximize2,
  Repeat2,
  Shrink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { setScoreDisplay } from "../../_matches/set-score-label";

export function MatchSetStrip({
  activeSetIndex,
  fullscreenAvailable = false,
  isFullscreen = false,
  onBack,
  onReturnToInput,
  onSelectSet,
  onShowScoreboard,
  onToggleFullscreen,
  sets,
}: {
  activeSetIndex: number;
  fullscreenAvailable?: boolean;
  isFullscreen?: boolean;
  onBack?: () => void;
  onReturnToInput?: () => void | Promise<void>;
  onSelectSet?: (index: number) => void;
  onShowScoreboard?: () => void;
  onToggleFullscreen?: () => void;
  sets: Array<{
    hasResult?: boolean;
    index: number;
    leftScore?: number;
    rightScore?: number;
    resultLabel?: string;
  }>;
}) {
  const showUtilities = Boolean(
    onBack || onShowScoreboard || onReturnToInput || onToggleFullscreen,
  );

  return (
    <div
      className={
        showUtilities
          ? "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5"
          : "min-w-0"
      }
    >
      <div className="flex min-w-0 flex-wrap content-start gap-1">
        {sets.map((set) => {
          const active = set.index === activeSetIndex;
          const score = setScoreDisplay({
            leftScore: set.leftScore,
            rightScore: set.rightScore,
            separator: ":",
          });
          const resultLabel = set.resultLabel ?? score.label;
          const hasResult = set.hasResult ?? score.hasScore;

          return (
            <button
              aria-current={active ? "step" : undefined}
              aria-pressed={active}
              className={`min-h-12 w-[4.5rem] rounded-md border px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 [@media(max-height:520px)]:min-h-10 ${
                active
                  ? "border-primary bg-accent text-foreground"
                  : hasResult
                    ? "border-border bg-card text-foreground enabled:hover:border-primary/35 enabled:hover:bg-accent"
                    : "border-border bg-background text-muted-foreground enabled:hover:border-primary/30 enabled:hover:bg-accent"
              }`}
              disabled={!onSelectSet}
              key={set.index}
              onClick={() => onSelectSet?.(set.index)}
              type="button"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-extrabold">
                  {set.index + 1}세트
                </span>
                {active ? (
                  <span className="text-[10px] font-extrabold text-primary">
                    현재
                  </span>
                ) : null}
              </div>
              <strong className="mt-0.5 block font-mono text-sm font-extrabold leading-none [@media(max-height:520px)]:text-[13px]">
                {resultLabel}
              </strong>
            </button>
          );
        })}
      </div>
      {showUtilities ? (
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
          {onShowScoreboard ? (
            <Button
              className="h-8 px-2.5"
              onClick={onShowScoreboard}
              size="sm"
              type="button"
              variant="ghost"
            >
              점수판으로 전환
            </Button>
          ) : null}
          {onReturnToInput ? (
            <Button
              className="h-8 px-2.5"
              onClick={() => void onReturnToInput()}
              size="sm"
              type="button"
              variant="ghost"
            >
              점수 입력으로 돌아가기
            </Button>
          ) : null}
          {fullscreenAvailable && onToggleFullscreen ? (
            <Button
              aria-label={isFullscreen ? "전체화면 해제" : "전체화면"}
              className="size-8"
              onClick={onToggleFullscreen}
              size="icon"
              title={isFullscreen ? "전체화면 해제" : "전체화면"}
              type="button"
              variant="ghost"
            >
              {isFullscreen ? <Shrink /> : <Maximize2 />}
            </Button>
          ) : null}
          {onBack ? (
            <Button
              aria-label="돌아가기"
              className="size-8"
              onClick={onBack}
              size="icon"
              title="돌아가기"
              type="button"
              variant="ghost"
            >
              <CornerUpLeft />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function MatchScreenActions({
  fullscreenAvailable,
  isFullscreen,
  onBack,
  onSwap,
  onToggleFullscreen,
}: {
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onBack?: () => void;
  onSwap?: () => void;
  onToggleFullscreen: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
      {onSwap ? (
        <Button
          aria-label="좌우 교체"
          className="size-8"
          onClick={onSwap}
          size="icon"
          title="좌우 교체"
          type="button"
          variant="ghost"
        >
          <ArrowLeftRight />
        </Button>
      ) : null}
      {onBack ? (
        <Button
          aria-label="돌아가기"
          className="size-8"
          onClick={onBack}
          size="icon"
          title="돌아가기"
          type="button"
          variant="ghost"
        >
          <CornerUpLeft />
        </Button>
      ) : null}
      <Button
        aria-label={isFullscreen ? "전체화면 해제" : "전체화면"}
        className="size-8"
        disabled={!fullscreenAvailable}
        onClick={onToggleFullscreen}
        size="icon"
        title={isFullscreen ? "전체화면 해제" : "전체화면"}
        type="button"
        variant="ghost"
      >
        {isFullscreen ? <Shrink /> : <Maximize2 />}
      </Button>
    </div>
  );
}

export function MatchInputActions({
  nextSetIndex,
  onBack,
  onSelectSet,
  onServerSwap,
  onSwap,
  serverSwapDisabled = false,
}: {
  nextSetIndex: number | null;
  onBack: () => void;
  onSelectSet: (index: number) => void;
  onServerSwap?: () => void;
  onSwap: () => void;
  serverSwapDisabled?: boolean;
}) {
  const utilityButtonClassName =
    "h-11 min-w-0 flex-col gap-0.5 px-1 text-[11px] leading-none lg:flex-row lg:gap-1.5 lg:px-2 lg:text-sm";

  return (
    <div className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,1fr)]">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Button
          className={utilityButtonClassName}
          onClick={onSwap}
          type="button"
          variant="outline"
        >
          <ArrowLeftRight />
          <span>좌우 교체</span>
        </Button>
        {onServerSwap ? (
          <Button
            aria-label="서브 바꾸기"
            className={`${utilityButtonClassName} border-primary/45 text-primary`}
            disabled={serverSwapDisabled}
            onClick={onServerSwap}
            type="button"
            variant="outline"
          >
            <Repeat2 />
            <span>서브 바꾸기</span>
          </Button>
        ) : null}
        <Button
          className={utilityButtonClassName}
          onClick={onBack}
          type="button"
          variant="outline"
        >
          <CornerUpLeft />
          <span>돌아가기</span>
        </Button>
      </div>
      <Button
        aria-label={
          nextSetIndex === null ? "다음 세트" : `${nextSetIndex + 1}세트로 이동`
        }
        className="h-11 w-full disabled:border-border disabled:bg-card disabled:text-muted-foreground disabled:opacity-100"
        disabled={nextSetIndex === null}
        onClick={() => {
          if (nextSetIndex !== null) onSelectSet(nextSetIndex);
        }}
        type="button"
      >
        다음 세트
      </Button>
    </div>
  );
}
