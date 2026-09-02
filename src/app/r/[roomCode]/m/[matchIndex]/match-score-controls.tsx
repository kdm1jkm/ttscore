import { useState } from "react";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import {
  appendOptionalScoreTextDigit,
  backspaceOptionalScoreText,
  defaultScoreText,
  optionalScoreTextValue,
} from "../../../../../components/ui/number-keypad-model.ts";
import { scoreControlDisplayValue } from "./match-display-side";
import { scoreboardPointCardClassName } from "./match-scoreboard-surface";

export function ScoreSide({
  label,
  score,
  onScoreChange,
  onMinus,
  onPlus,
}: {
  label: string;
  score: number | undefined;
  onScoreChange: (score: number | undefined) => void;
  onMinus: () => void;
  onPlus: () => void;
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
    <div className="grid min-h-0 min-w-0 gap-2 lg:gap-3">
      <button
        aria-label={`${label} 점수 수정, ${score === undefined ? "현재 입력 안 됨" : `현재 ${score}점`}`}
        className={`${scoreboardPointCardClassName} h-[clamp(6rem,24vmin,11rem)] w-full cursor-pointer grid-rows-[minmax(0,1fr)_auto] py-1 text-center outline-none transition-colors hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25`}
        onClick={openKeypad}
        type="button"
      >
        <span className="self-center font-mono text-[clamp(48px,14vmin,96px)] font-black leading-none">
          {displayScore}
        </span>
        <span className="text-[11px] font-extrabold text-muted-foreground">
          점수 수정
        </span>
      </button>
      <ScoreStepButtons label={label} onMinus={onMinus} onPlus={onPlus} />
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
      className={`grid h-11 min-w-0 grid-cols-[auto_auto] place-content-center items-center gap-1 rounded-lg border bg-card px-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 [@media(max-height:520px)]:h-10 lg:h-12 ${
        sign === "+"
          ? "border-primary/45 text-primary"
          : "border-border text-muted-foreground"
      }`}
      onClick={onClick}
      type="button"
    >
      <span
        aria-hidden="true"
        className="font-mono text-xl font-black leading-none"
      >
        {sign}
      </span>
      <span className="text-[11px] font-extrabold sm:text-xs">{action}</span>
    </button>
  );
}

function ScoreStepButtons({
  label,
  onMinus,
  onPlus,
}: {
  label: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <ScoreStepButton label={label} sign="-" onClick={onMinus} />
      <ScoreStepButton label={label} sign="+" onClick={onPlus} />
    </div>
  );
}
