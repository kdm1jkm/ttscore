import {
  ArrowLeftRight,
  CornerUpLeft,
  Maximize2,
  MonitorUp,
  Repeat2,
  Shrink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { setScoreDisplay } from "../../_matches/set-score-label";

export function MatchSetStrip({
  activeSetIndex,
  onSelectSet,
  sets,
}: {
  activeSetIndex: number;
  onSelectSet?: (index: number) => void;
  sets: Array<{
    hasResult?: boolean;
    index: number;
    leftScore?: number;
    rightScore?: number;
    resultLabel?: string;
  }>;
}) {
  return (
    <nav aria-label="세트 선택" className="w-0 min-w-full overflow-x-auto">
      <div className="flex min-w-max border-b border-border">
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
              className={`-mb-px min-h-11 w-16 border-b-2 px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring lg:w-20 lg:px-2 ${
                active
                  ? "border-primary text-foreground"
                  : hasResult
                    ? "border-transparent text-foreground enabled:hover:bg-muted"
                    : "border-transparent text-muted-foreground enabled:hover:bg-muted"
              }`}
              disabled={!onSelectSet}
              key={set.index}
              onClick={() => onSelectSet?.(set.index)}
              type="button"
            >
              <span className="block text-[11px] font-semibold">
                {set.index + 1}세트
              </span>
              <strong className="mt-0.5 block font-mono text-[13px] font-semibold leading-none">
                {resultLabel}
              </strong>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function MatchInputToolbar({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button
        aria-label="돌아가기"
        className="size-11"
        onClick={onBack}
        size="icon"
        title="돌아가기"
        type="button"
        variant="ghost"
      >
        <CornerUpLeft />
      </Button>
    </div>
  );
}

export function MatchScoreboardToolbar({
  fullscreenAvailable,
  isFullscreen,
  onBack,
  onReturnToInput,
  onToggleFullscreen,
}: {
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onBack?: () => void;
  onReturnToInput?: () => void | Promise<void>;
  onToggleFullscreen: () => void;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      {onReturnToInput ? (
        <Button
          className="h-11 px-3"
          onClick={() => void onReturnToInput()}
          type="button"
          variant="ghost"
        >
          <CornerUpLeft />
          점수 입력으로 돌아가기
        </Button>
      ) : onBack ? (
        <Button
          aria-label="돌아가기"
          className="size-11"
          onClick={onBack}
          size="icon"
          title="돌아가기"
          type="button"
          variant="ghost"
        >
          <CornerUpLeft />
        </Button>
      ) : (
        <span />
      )}
      <Button
        aria-label={isFullscreen ? "전체화면 해제" : "전체화면"}
        className="size-11"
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
  onSelectSet,
  onServerSwap,
  onShowScoreboard,
  onSwap,
  serverSwapDisabled = false,
}: {
  nextSetIndex: number | null;
  onSelectSet: (index: number) => void;
  onServerSwap?: () => void;
  onShowScoreboard: () => void;
  onSwap: () => void;
  serverSwapDisabled?: boolean;
}) {
  const utilityButtonClassName =
    "h-11 min-w-0 gap-1 px-1 text-[11px] leading-none lg:h-12 lg:justify-start lg:gap-2 lg:border-b lg:border-b-border lg:px-3 lg:text-sm";

  return (
    <section
      aria-label="점수 입력 조작"
      className="w-full lg:flex lg:h-full lg:items-end"
    >
      <div className="grid w-full gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.45fr)] lg:grid-cols-1 lg:gap-2">
        <div className="grid grid-cols-2 gap-1.5 min-[390px]:grid-cols-3 lg:grid-cols-1 lg:gap-0 lg:border-t lg:border-border">
          <Button
            className={utilityButtonClassName}
            onClick={onSwap}
            type="button"
            variant="ghost"
          >
            <ArrowLeftRight />
            <span>좌우 교체</span>
          </Button>
          <Button
            aria-label="서브 바꾸기"
            className={utilityButtonClassName}
            disabled={!onServerSwap || serverSwapDisabled}
            onClick={onServerSwap}
            type="button"
            variant="ghost"
          >
            <Repeat2 />
            <span>서브 바꾸기</span>
          </Button>
          <Button
            aria-label="점수판으로 전환"
            className={`${utilityButtonClassName} col-span-2 min-[390px]:col-span-1 lg:col-span-1`}
            onClick={onShowScoreboard}
            type="button"
            variant="ghost"
          >
            <MonitorUp />
            <span>점수판으로 전환</span>
          </Button>
        </div>
        <Button
          aria-label={
            nextSetIndex === null
              ? "다음 세트"
              : `${nextSetIndex + 1}세트로 이동`
          }
          className="h-11 w-full lg:h-12 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
          disabled={nextSetIndex === null}
          onClick={() => {
            if (nextSetIndex !== null) onSelectSet(nextSetIndex);
          }}
          type="button"
        >
          다음 세트
        </Button>
      </div>
    </section>
  );
}
