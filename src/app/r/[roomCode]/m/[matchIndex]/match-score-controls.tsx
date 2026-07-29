import { useState } from "react";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import {
  appendOptionalScoreTextDigit,
  backspaceOptionalScoreText,
  defaultScoreText,
  optionalScoreTextValue,
} from "../../../../../components/ui/number-keypad-model.ts";
import { scoreControlDisplayValue } from "./match-display-side";

export function ScoreSide({
  label,
  score,
  onScoreChange,
  onMinus,
  onPlus,
  serving = false,
}: {
  label: string;
  score: number | undefined;
  onScoreChange: (score: number | undefined) => void;
  onMinus: () => void;
  onPlus: () => void;
  serving?: boolean;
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
    <div
      className={`relative mx-auto grid min-h-0 w-full max-w-sm min-w-0 self-center gap-2 rounded-xl border p-2 text-foreground [grid-template-rows:auto_auto_auto] [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5 lg:max-w-md lg:gap-3 lg:rounded-2xl lg:p-4 ${
        serving
          ? "border-primary/65 bg-primary/5 shadow-md"
          : "border-border bg-card"
      }`}
    >
      {serving ? (
        <span className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-primary/35 bg-background px-1.5 py-0.5 text-[10px] font-black leading-none text-primary [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:text-[9px]">
          현재 서브
        </span>
      ) : null}
      <div className="flex min-w-0 items-center justify-center gap-1.5">
        <strong className="min-w-0 truncate text-center text-base font-extrabold sm:text-lg [@media(max-height:520px)]:text-sm lg:text-xl">
          {label}
        </strong>
      </div>
      <button
        aria-label={`${label} 점수 수정, ${score === undefined ? "현재 입력 안 됨" : `현재 ${score}점`}`}
        className="mx-auto grid h-[clamp(4rem,18vmin,7rem)] w-[min(100%,7rem)] cursor-pointer grid-rows-[minmax(0,1fr)_auto] place-items-center rounded-lg border border-border bg-background px-2 py-1 text-center text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25 [@media(max-height:520px)]:h-14 lg:h-[clamp(7rem,24vh,11rem)] lg:w-40 lg:rounded-xl"
        onClick={openKeypad}
        type="button"
      >
        <span className="self-center font-mono text-[clamp(40px,13vmin,72px)] font-black leading-none [@media(max-height:520px)]:text-5xl">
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
