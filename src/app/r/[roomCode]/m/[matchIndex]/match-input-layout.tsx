import {
  ArrowLeftRight,
  CornerUpLeft,
  Maximize2,
  MonitorUp,
  Repeat2,
  Shrink,
} from "lucide-react";
import { MatchInputLayoutAppearance } from "@/components/ui/app/r/[roomCode]/m/[matchIndex]/match-input-layout";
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
    <MatchInputLayoutAppearance as="nav" part="nav" aria-label="세트 선택">
      <MatchInputLayoutAppearance as="div" part="div1">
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
            <MatchInputLayoutAppearance
              as="button"
              aria-current={active ? "step" : undefined}
              aria-pressed={active}
              part={[
                "setButton",
                active
                  ? "setButtonActive"
                  : hasResult
                    ? "setButtonResult"
                    : "setButtonEmpty",
              ]}
              disabled={!onSelectSet}
              key={set.index}
              onClick={() => onSelectSet?.(set.index)}
              type="button"
            >
              <MatchInputLayoutAppearance as="div" part="div2">
                <MatchInputLayoutAppearance as="span" part="span1">
                  {set.index + 1}세트
                </MatchInputLayoutAppearance>
                {active ? (
                  <MatchInputLayoutAppearance as="span" part="span2" />
                ) : null}
              </MatchInputLayoutAppearance>
              <MatchInputLayoutAppearance as="strong" part="strong">
                {resultLabel}
              </MatchInputLayoutAppearance>
            </MatchInputLayoutAppearance>
          );
        })}
      </MatchInputLayoutAppearance>
    </MatchInputLayoutAppearance>
  );
}

export function MatchInputToolbar({ onBack }: { onBack: () => void }) {
  return (
    <MatchInputLayoutAppearance as="div" part="div3">
      <MatchInputLayoutAppearance
        as={Button}
        part="button1"
        aria-label="돌아가기"
        onClick={onBack}
        size="icon"
        title="돌아가기"
        type="button"
        variant="outline"
      >
        <CornerUpLeft />
      </MatchInputLayoutAppearance>
    </MatchInputLayoutAppearance>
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
    <MatchInputLayoutAppearance as="div" part="div4">
      {onReturnToInput ? (
        <MatchInputLayoutAppearance
          as={Button}
          part="button2"
          onClick={() => void onReturnToInput()}
          type="button"
          variant="outline"
        >
          <CornerUpLeft />
          점수 입력으로 돌아가기
        </MatchInputLayoutAppearance>
      ) : onBack ? (
        <MatchInputLayoutAppearance
          as={Button}
          part="button3"
          aria-label="돌아가기"
          onClick={onBack}
          size="icon"
          title="돌아가기"
          type="button"
          variant="outline"
        >
          <CornerUpLeft />
        </MatchInputLayoutAppearance>
      ) : (
        <span />
      )}
      <MatchInputLayoutAppearance
        as={Button}
        part="button4"
        aria-label={isFullscreen ? "전체화면 해제" : "전체화면"}
        disabled={!fullscreenAvailable}
        onClick={onToggleFullscreen}
        size="icon"
        title={isFullscreen ? "전체화면 해제" : "전체화면"}
        type="button"
        variant="outline"
      >
        {isFullscreen ? <Shrink /> : <Maximize2 />}
      </MatchInputLayoutAppearance>
    </MatchInputLayoutAppearance>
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
  return (
    <MatchInputLayoutAppearance
      as="section"
      part="section"
      aria-label="점수 입력 조작"
    >
      <MatchInputLayoutAppearance as="div" part="div5">
        <MatchInputLayoutAppearance as="div" part="div6">
          <MatchInputLayoutAppearance
            as={Button}
            part="utilityButton"
            onClick={onSwap}
            type="button"
            variant="outline"
          >
            <ArrowLeftRight />
            <span>좌우 교체</span>
          </MatchInputLayoutAppearance>
          <MatchInputLayoutAppearance
            as={Button}
            aria-label="서브 바꾸기"
            part={["utilityButton", "serverButton"]}
            disabled={!onServerSwap || serverSwapDisabled}
            onClick={onServerSwap}
            type="button"
            variant="outline"
          >
            <Repeat2 />
            <span>서브 바꾸기</span>
          </MatchInputLayoutAppearance>
          <MatchInputLayoutAppearance
            as={Button}
            aria-label="점수판으로 전환"
            part="utilityButton"
            onClick={onShowScoreboard}
            type="button"
            variant="outline"
          >
            <MonitorUp />
            <span>점수판으로 전환</span>
          </MatchInputLayoutAppearance>
        </MatchInputLayoutAppearance>
        <MatchInputLayoutAppearance
          as={Button}
          part="button5"
          aria-label={
            nextSetIndex === null
              ? "다음 세트"
              : `${nextSetIndex + 1}세트로 이동`
          }
          disabled={nextSetIndex === null}
          onClick={() => {
            if (nextSetIndex !== null) onSelectSet(nextSetIndex);
          }}
          type="button"
        >
          다음 세트
        </MatchInputLayoutAppearance>
      </MatchInputLayoutAppearance>
    </MatchInputLayoutAppearance>
  );
}
