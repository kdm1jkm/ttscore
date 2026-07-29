import { useState } from "react";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import { cn } from "@/lib/utils";
import {
  appendScoreTextDigit,
  backspaceScoreText,
  defaultScoreText,
  scoreTextValue,
} from "../../../../components/ui/number-keypad-model.ts";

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
        <NumberKeypadDialog
          ariaLabel={`${label} 입력`}
          displayLabel={label}
          displayValue={draftValue}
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
