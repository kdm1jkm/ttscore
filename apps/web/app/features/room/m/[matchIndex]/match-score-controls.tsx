import { useState } from "react";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import {
  appendOptionalScoreTextDigit,
  backspaceOptionalScoreText,
  defaultScoreText,
  optionalScoreTextValue,
} from "@/components/ui/number-keypad-model";
import { scoreControlDisplayValue } from "./match-display-side";
import { scoreboardPointCardClassName } from "./match-scoreboard-surface";

export function ScoreSide({
  invalid = false,
  label,
  score,
  onIncrement,
}: {
  invalid?: boolean;
  label: string;
  score: number | undefined;
  onIncrement: () => void;
}) {
  const displayScore = scoreControlDisplayValue(score);

  return (
    <div className="grid min-h-0 min-w-0 phone-landscape:h-full">
      <button
        aria-invalid={invalid || undefined}
        aria-label={`${label} 1점 추가, ${score === undefined ? "현재 입력 안 됨" : `현재 ${score}점`}`}
        className={`${scoreboardPointCardClassName} h-20 w-full cursor-pointer phone-landscape:h-full grid-rows-[minmax(0,1fr)_auto] py-1 text-center outline-none transition-colors touch-manipulation hover:bg-muted active:bg-foreground/15 focus-visible:ring-3 focus-visible:ring-ring ${
          invalid
            ? "border-2 border-destructive"
            : "border border-border shadow-xs"
        }`}
        onClick={onIncrement}
        type="button"
      >
        <span className="self-center font-mono text-5xl font-bold leading-none phone-landscape:text-[clamp(48px,20vmin,96px)]">
          {displayScore}
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">
          +1
        </span>
      </button>
    </div>
  );
}

const correctionButtonClassName =
  "h-14 min-w-0 touch-manipulation rounded-lg border border-border px-1 text-sm font-medium text-muted-foreground shadow-xs transition-colors hover:bg-muted active:bg-foreground/15 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring phone-landscape:h-auto";

export function ScoreCorrections({
  label,
  score,
  onDecrement,
  onScoreChange,
}: {
  label: string;
  score: number | undefined;
  onDecrement: () => void;
  onScoreChange: (score: number | undefined) => void;
}) {
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [draftScore, setDraftScore] = useState("");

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
    <div className="grid grid-cols-2 gap-1 phone-landscape:grid-cols-1 phone-landscape:grid-rows-2">
      <button
        aria-label={`${label} 1점 빼기`}
        className={correctionButtonClassName}
        onClick={onDecrement}
        type="button"
      >
        −1
      </button>
      <button
        aria-label={`${label} 점수 직접 입력`}
        className={correctionButtonClassName}
        onClick={openKeypad}
        type="button"
      >
        직접 입력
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
