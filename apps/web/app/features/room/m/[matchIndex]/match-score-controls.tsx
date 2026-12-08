import { useState } from "react";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import {
  appendOptionalScoreTextDigit,
  backspaceOptionalScoreText,
  defaultScoreText,
  optionalScoreTextValue,
} from "@/components/ui/number-keypad-model";
import type { DisplaySide } from "./match-display-side";
import { scoreControlDisplayValue } from "./match-display-side";
import { scoreboardPointCardClassName } from "./match-scoreboard-surface";

export function ScoreSide({
  invalid = false,
  label,
  score,
  onScoreChange,
}: {
  invalid?: boolean;
  label: string;
  score: number | undefined;
  onScoreChange: (score: number | undefined) => void;
}) {
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [draftScore, setDraftScore] = useState("");
  const displayScore = scoreControlDisplayValue(score);

  function openKeypad() {
    setDraftScore(score === undefined ? "" : defaultScoreText);
    setKeypadOpen(true);
  }

  function pushDigit(digit: string) {
    setDraftScore((current) => appendOptionalScoreTextDigit(current, digit));
  }

  function backspace() {
    setDraftScore(backspaceOptionalScoreText);
  }

  function clearDraft() {
    setDraftScore("");
  }

  function applyDraft() {
    onScoreChange(optionalScoreTextValue(draftScore));
    setKeypadOpen(false);
  }

  return (
    <div className="grid min-h-0 min-w-0 phone-landscape:h-full">
      <button
        aria-invalid={invalid || undefined}
        aria-label={`${label} 점수 수정, ${score === undefined ? "현재 입력 안 됨" : `현재 ${score}점`}`}
        className={`${scoreboardPointCardClassName} h-20 w-full cursor-pointer phone-landscape:h-full grid-rows-[minmax(0,1fr)_auto] py-1 text-center outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring ${
          invalid
            ? "border-2 border-destructive"
            : "border border-border shadow-xs"
        }`}
        onClick={openKeypad}
        type="button"
      >
        <span className="self-center font-mono text-5xl font-bold leading-none phone-landscape:text-[clamp(48px,20vmin,96px)]">
          {displayScore}
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">
          점수 수정
        </span>
      </button>
      {keypadOpen ? (
        <NumberKeypadDialog
          ariaLabel={`${label} 점수 입력`}
          displayLabel={label}
          displayValue={draftScore}
          onApply={applyDraft}
          onBackspace={backspace}
          onClear={clearDraft}
          onClose={() => setKeypadOpen(false)}
          onDigit={pushDigit}
        />
      ) : null}
    </div>
  );
}

function ScoreStepButton({
  label,
  sign,
  onClick,
}: {
  label: string;
  sign: "+" | "-";
  onClick: () => void;
}) {
  const action = sign === "+" ? "1점 추가" : "1점 빼기";

  return (
    <button
      aria-label={`${label} ${action}`}
      className={`grid h-14 min-w-0 grid-cols-[auto_auto] place-content-center items-center gap-1 rounded-lg border border-border px-1 shadow-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring phone-landscape:h-auto ${
        sign === "+"
          ? "text-foreground phone-landscape:order-first"
          : "text-muted-foreground"
      }`}
      onClick={onClick}
      type="button"
    >
      <span
        aria-hidden="true"
        className="font-mono text-2xl font-bold leading-none min-[480px]:text-xl phone-landscape:text-3xl"
      >
        {sign}
      </span>
      <span className="hidden whitespace-nowrap text-xs font-medium min-[480px]:inline">
        {action}
      </span>
    </button>
  );
}

/** 양쪽 선수의 1점 증감 버튼. 바로 위 점수판의 좌우 배치를 따른다. */
export function MatchScoreStepPad({
  leftName,
  onStep,
  rightName,
}: {
  leftName: string;
  onStep: (side: DisplaySide, delta: -1 | 1) => void;
  rightName: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 phone-landscape:h-full">
      {(
        [
          ["left", leftName],
          ["right", rightName],
        ] as const
      ).map(([side, name]) => (
        <div
          className="grid grid-cols-2 gap-1 phone-landscape:grid-cols-1 phone-landscape:grid-rows-[minmax(0,2fr)_minmax(0,1fr)]"
          key={side}
        >
          <ScoreStepButton
            label={name}
            onClick={() => onStep(side, -1)}
            sign="-"
          />
          <ScoreStepButton
            label={name}
            onClick={() => onStep(side, 1)}
            sign="+"
          />
        </div>
      ))}
    </div>
  );
}
