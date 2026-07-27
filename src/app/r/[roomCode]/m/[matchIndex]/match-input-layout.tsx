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
      <div className="flex min-w-max gap-1 pb-0.5 lg:gap-1.5">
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
              className={`min-h-11 w-16 rounded-lg border px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 [@media(max-height:520px)]:min-h-10 lg:w-20 lg:px-2 ${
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
                <span className="text-[11px] font-extrabold">
                  {set.index + 1}세트
                </span>
                {active ? (
                  <span className="size-1.5 rounded-full bg-primary" />
                ) : null}
              </div>
              <strong className="mt-0.5 block font-mono text-[13px] font-extrabold leading-none">
                {resultLabel}
              </strong>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function MatchInputToolbar({
  onBack,
  onShowScoreboard,
}: {
  onBack: () => void;
  onShowScoreboard?: () => void;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <Button
        aria-label="돌아가기"
        className="size-11 [@media(max-height:520px)]:size-10"
        onClick={onBack}
        size="icon"
        title="돌아가기"
        type="button"
        variant="outline"
      >
        <CornerUpLeft />
      </Button>
      {onShowScoreboard ? (
        <Button
          className="h-11 px-3 [@media(max-height:520px)]:h-10"
          onClick={onShowScoreboard}
          type="button"
          variant="outline"
        >
          <MonitorUp />
          점수판으로 전환
        </Button>
      ) : null}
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
          className="h-11 px-3 [@media(max-height:520px)]:h-10"
          onClick={() => void onReturnToInput()}
          type="button"
          variant="outline"
        >
          <CornerUpLeft />
          점수 입력으로 돌아가기
        </Button>
      ) : onBack ? (
        <Button
          aria-label="돌아가기"
          className="size-11 [@media(max-height:520px)]:size-10"
          onClick={onBack}
          size="icon"
          title="돌아가기"
          type="button"
          variant="outline"
        >
          <CornerUpLeft />
        </Button>
      ) : (
        <span />
      )}
      <Button
        aria-label={isFullscreen ? "전체화면 해제" : "전체화면"}
        className="size-11 [@media(max-height:520px)]:size-10"
        disabled={!fullscreenAvailable}
        onClick={onToggleFullscreen}
        size="icon"
        title={isFullscreen ? "전체화면 해제" : "전체화면"}
        type="button"
        variant="outline"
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
    "h-11 min-w-0 gap-1 px-1 text-[11px] leading-none [@media(max-height:520px)]:h-10 lg:h-12 lg:justify-start lg:gap-2 lg:px-3 lg:text-sm";

  return (
    <section
      aria-label="경기 조작"
      className="grid w-full gap-1.5 [@media(min-width:500px)]:grid-cols-[minmax(0,1fr)_minmax(8rem,0.45fr)] lg:flex lg:h-full lg:flex-col lg:gap-3"
    >
      <div className="hidden lg:block">
        <p className="text-sm font-black text-foreground">경기 조작</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          점수 입력에 필요한 도구를 한곳에서 관리합니다.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-1.5 lg:mt-auto lg:grid-cols-1 lg:gap-2">
        <Button
          className={utilityButtonClassName}
          onClick={onSwap}
          type="button"
          variant="outline"
        >
          <ArrowLeftRight />
          <span>좌우 교체</span>
        </Button>
        <Button
          aria-label="서브 바꾸기"
          className={`${utilityButtonClassName} border-primary/45 text-primary`}
          disabled={!onServerSwap || serverSwapDisabled}
          onClick={onServerSwap}
          type="button"
          variant="outline"
        >
          <Repeat2 />
          <span>서브 바꾸기</span>
        </Button>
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
        className="h-11 w-full [@media(max-height:520px)]:h-10 lg:h-12 disabled:border-border disabled:bg-card disabled:text-muted-foreground disabled:opacity-100"
        disabled={nextSetIndex === null}
        onClick={() => {
          if (nextSetIndex !== null) onSelectSet(nextSetIndex);
        }}
        type="button"
      >
        다음 세트
      </Button>
    </section>
  );
}
