"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  appendScoreTextDigit,
  backspaceScoreText,
  defaultScoreText,
  scoreTextValue,
} from "@/lib/score-keypad";
import { cn } from "@/lib/utils";
import { ScoreKeypadGrid } from "./score-keypad-grid";

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export function NumberKeypadField({
  compact = false,
  dense = false,
  disabled = false,
  label,
  max,
  min,
  name,
  onChange,
  showLabel = true,
  value,
}: {
  compact?: boolean;
  dense?: boolean;
  disabled?: boolean;
  label: string;
  max: number;
  min: number;
  name?: string;
  onChange: (value: number) => void;
  showLabel?: boolean;
  value: number;
}) {
  const [open, setOpen] = useState(false);
  const [draftValue, setDraftValue] = useState(String(value));
  const [replaceOnNextDigit, setReplaceOnNextDigit] = useState(false);
  const normalizedValue = clampNumber(value, min, max);

  function openKeypad() {
    setDraftValue(String(normalizedValue));
    setReplaceOnNextDigit(true);
    setOpen(true);
  }

  function applyDraft() {
    onChange(clampNumber(scoreTextValue(draftValue), min, max));
    setOpen(false);
  }

  return (
    <div className="grid w-full gap-1.5">
      <span
        className={
          showLabel
            ? "text-[13px] font-extrabold text-muted-foreground select-none"
            : "sr-only"
        }
      >
        {label}
      </span>
      {name ? (
        <input name={name} type="hidden" value={normalizedValue} />
      ) : null}
      <button
        aria-label={`${label} ${normalizedValue}`}
        className={cn(
          "grid w-full place-items-center rounded-[6px] border border-input bg-background/70 px-3 py-1 font-mono text-[15px] font-black text-foreground transition-colors outline-none hover:border-primary/45 hover:bg-accent focus-visible:border-ring focus-visible:bg-card focus-visible:ring-3 focus-visible:ring-ring/45 disabled:pointer-events-none disabled:bg-input/50 disabled:opacity-50",
          dense
            ? "h-7 min-w-14 px-2 text-[13px]"
            : compact
              ? "h-10 min-w-16"
              : "h-[3.25rem] min-w-24",
        )}
        disabled={disabled}
        onClick={openKeypad}
        type="button"
      >
        {normalizedValue}
      </button>
      {open ? (
        <NumberKeypadModal
          draftValue={draftValue}
          label={label}
          onApply={applyDraft}
          onBackspace={() => setDraftValue(backspaceScoreText)}
          onClear={() => {
            setDraftValue(defaultScoreText);
            setReplaceOnNextDigit(false);
          }}
          onClose={() => setOpen(false)}
          onDigit={(digit) => {
            setDraftValue((current) =>
              replaceOnNextDigit
                ? appendScoreTextDigit(defaultScoreText, digit)
                : appendScoreTextDigit(current, digit),
            );
            setReplaceOnNextDigit(false);
          }}
        />
      ) : null}
    </div>
  );
}

function NumberKeypadModal({
  draftValue,
  label,
  onApply,
  onBackspace,
  onClear,
  onClose,
  onDigit,
}: {
  draftValue: string;
  label: string;
  onApply: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onDigit: (digit: string) => void;
}) {
  return (
    <div
      aria-label={`${label} 입력`}
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
    >
      <button
        aria-label={`${label} 입력 닫기`}
        className="absolute inset-0 bg-foreground/35"
        onClick={onClose}
        type="button"
      />
      <div className="relative z-10 grid w-full max-w-[18rem] gap-3 rounded-xl border border-border bg-card p-3 text-foreground shadow-xl">
        <div className="grid gap-1 rounded-lg border border-border bg-background px-3 py-2 text-center">
          <span className="text-xs font-extrabold text-muted-foreground">
            {label}
          </span>
          <strong className="font-mono text-4xl font-black leading-none">
            {draftValue}
          </strong>
        </div>
        <ScoreKeypadGrid
          buttonClassName="grid h-14 place-items-center rounded-lg border border-border bg-background font-mono text-xl font-black text-foreground shadow-sm transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
          onBackspace={onBackspace}
          onClear={onClear}
          onDigit={onDigit}
        />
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
