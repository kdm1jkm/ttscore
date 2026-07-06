"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { integerOrZero } from "@/lib/numbers";

const keypadDigits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export function ScoreSide({
  label,
  score,
  onScoreChange,
}: {
  label: string;
  score: number;
  onScoreChange: (score: number) => void;
}) {
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [draftScore, setDraftScore] = useState(String(score));

  function openKeypad() {
    setDraftScore("0");
    setKeypadOpen(true);
  }

  function pushDigit(digit: string) {
    setDraftScore((current) => {
      const next = current === "0" ? digit : `${current}${digit}`;

      return next.slice(0, 3);
    });
  }

  function backspace() {
    setDraftScore((current) => current.slice(0, -1) || "0");
  }

  function clearDraft() {
    setDraftScore("0");
  }

  function applyDraft() {
    onScoreChange(integerOrZero(draftScore));
    setKeypadOpen(false);
  }

  return (
    <div className="grid min-h-0 min-w-0 self-center gap-2 rounded-lg border border-border bg-card p-2 text-foreground shadow-sm [grid-template-rows:auto_auto] sm:p-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5">
      <strong className="min-w-0 truncate text-center text-lg font-extrabold sm:text-xl [@media(max-height:520px)]:text-sm">
        {label}
      </strong>
      <button
        aria-label={`${label} 점수`}
        className="grid aspect-[4/3] min-h-0 w-full cursor-pointer place-items-center rounded-lg border border-border bg-background/80 text-center font-mono text-[clamp(48px,18vmin,124px)] font-black leading-none text-foreground shadow-inner outline-none transition hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25"
        onClick={openKeypad}
        type="button"
      >
        {score}
      </button>
      {keypadOpen ? (
        <ScoreKeypad
          draftScore={draftScore}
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
  return (
    <button
      aria-label={`${label} ${sign}`}
      className="grid h-12 min-w-0 place-items-center rounded-lg border border-border bg-card px-1 text-foreground shadow-sm transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
      onClick={onClick}
      type="button"
    >
      <span className="font-mono text-2xl font-black leading-none">{sign}</span>
    </button>
  );
}

export function ScoreStepButtons({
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

function ScoreKeypad({
  draftScore,
  onApply,
  onBackspace,
  onClear,
  onClose,
  onDigit,
}: {
  draftScore: string;
  onApply: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onDigit: (digit: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        aria-label="키패드 닫기"
        className="absolute inset-0 bg-foreground/35"
        onClick={onClose}
        type="button"
      />
      <div className="relative z-10 grid w-full max-w-[18rem] gap-3 rounded-xl border border-border bg-card p-3 text-foreground shadow-xl">
        <div className="rounded-lg border border-border bg-background px-3 py-2 text-center font-mono text-4xl font-black leading-none">
          {draftScore}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {keypadDigits.map((digit) => (
            <KeypadButton key={digit} onClick={() => onDigit(digit)}>
              {digit}
            </KeypadButton>
          ))}
          <KeypadButton onClick={onBackspace}>←</KeypadButton>
          <KeypadButton onClick={() => onDigit("0")}>0</KeypadButton>
          <KeypadButton onClick={onClear}>C</KeypadButton>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            className="h-11"
            onClick={onClose}
            type="button"
            variant="outline"
          >
            취소
          </Button>
          <Button className="h-11" onClick={onApply} type="button">
            적용
          </Button>
        </div>
      </div>
    </div>
  );
}

function KeypadButton({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      className="grid h-14 place-items-center rounded-lg border border-border bg-background font-mono text-xl font-black text-foreground shadow-sm transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
