import { ArrowLeftRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import {
  appendOptionalScoreTextDigit,
  backspaceOptionalScoreText,
  defaultScoreText,
  optionalScoreTextValue,
} from "@/lib/score-keypad";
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
    <div className="grid min-h-0 min-w-0 self-center gap-2 rounded-lg border border-border bg-card p-2 text-foreground [grid-template-rows:auto_auto_auto] sm:p-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5">
      <div className="flex min-w-0 items-center justify-center gap-1.5">
        <strong className="min-w-0 truncate text-center text-lg font-extrabold sm:text-xl [@media(max-height:520px)]:text-sm">
          {label}
        </strong>
        {serving ? (
          <span className="shrink-0 rounded-full border border-primary/35 bg-primary/10 px-1.5 py-0.5 text-[10px] font-black leading-none text-primary [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:text-[9px]">
            서브
          </span>
        ) : null}
      </div>
      <button
        aria-label={`${label} 점수 수정, ${score === undefined ? "현재 입력 안 됨" : `현재 ${score}점`}`}
        className="grid aspect-[4/3] min-h-0 w-full cursor-pointer grid-rows-[minmax(0,1fr)_auto] place-items-center rounded-md border border-border bg-background px-2 py-1.5 text-center text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25"
        onClick={openKeypad}
        type="button"
      >
        <span className="self-center font-mono text-[clamp(48px,18vmin,124px)] font-black leading-none">
          {displayScore}
        </span>
        <span className="text-xs font-extrabold text-muted-foreground [@media(max-height:520px)]:text-[11px]">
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

export function ServerSwapButton({
  disabled,
  onClick,
}: {
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      aria-label="서브 교환"
      className="h-8 gap-1 px-2 text-[11px] font-extrabold [@media(max-height:520px)]:h-7 [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:text-[10px]"
      disabled={disabled}
      onClick={onClick}
      size="sm"
      type="button"
      variant="outline"
    >
      <ArrowLeftRight className="size-3.5" />
      서브 교환
    </Button>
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
      className={`grid h-12 min-w-0 grid-rows-[auto_auto] place-content-center items-center gap-0 rounded-md border bg-card px-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 sm:grid-cols-[auto_auto] sm:grid-rows-none sm:gap-1 ${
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
