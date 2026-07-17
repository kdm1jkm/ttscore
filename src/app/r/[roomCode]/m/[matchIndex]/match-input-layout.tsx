import { ArrowLeftRight, CornerUpLeft, Maximize2, Shrink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setScoreDisplay } from "../../_matches/set-score-label";

export function MatchSetStrip({
  activeSetIndex,
  fullscreenAvailable,
  isFullscreen,
  onToggleFullscreen,
  onBack,
  onSelectSet,
  onSwap,
  sets,
}: {
  activeSetIndex: number;
  fullscreenAvailable: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack?: () => void;
  onSelectSet?: (index: number) => void;
  onSwap?: () => void;
  sets: Array<{
    index: number;
    leftScore?: number;
    rightScore?: number;
  }>;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5">
      <div className="flex min-w-0 flex-wrap content-start gap-1">
        {sets.map((set) => {
          const active = set.index === activeSetIndex;
          const score = setScoreDisplay({
            leftScore: set.leftScore,
            rightScore: set.rightScore,
            separator: ":",
          });

          return (
            <button
              aria-pressed={active}
              className={`min-h-10 w-[3.75rem] rounded-md border px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 ${
                active
                  ? "border-border border-b-2 border-b-primary bg-card text-foreground"
                  : score.hasScore
                    ? "border-border bg-card text-foreground enabled:hover:border-primary/35 enabled:hover:bg-accent"
                    : "border-border bg-background text-muted-foreground enabled:hover:border-primary/30 enabled:hover:bg-accent"
              }`}
              disabled={!onSelectSet}
              key={set.index}
              onClick={() => onSelectSet?.(set.index)}
              type="button"
            >
              <div className="flex items-center justify-between gap-0.5">
                <span className="font-mono text-[11px] font-extrabold uppercase opacity-75">
                  S{set.index + 1}
                </span>
                <strong className="font-mono text-sm font-extrabold leading-none [@media(max-height:520px)]:text-[13px]">
                  {score.label}
                </strong>
              </div>
            </button>
          );
        })}
      </div>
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
    </div>
  );
}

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
