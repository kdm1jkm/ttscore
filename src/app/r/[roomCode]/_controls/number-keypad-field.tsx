import { useState } from "react";
import { NumberKeypadFieldAppearance } from "@/components/ui/app/r/[roomCode]/_controls/number-keypad-field";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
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
    <NumberKeypadFieldAppearance as="div" part="div">
      <NumberKeypadFieldAppearance
        as="span"
        part={showLabel ? "label" : "hiddenLabel"}
      >
        {label}
      </NumberKeypadFieldAppearance>
      {name ? (
        <input name={name} type="hidden" value={normalizedValue} />
      ) : null}
      <NumberKeypadFieldAppearance
        as="button"
        aria-label={`${label} ${normalizedValue}`}
        part={["trigger", dense ? "dense" : compact ? "compact" : "regular"]}
        disabled={disabled}
        onClick={openKeypad}
        type="button"
      >
        {normalizedValue}
      </NumberKeypadFieldAppearance>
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
    </NumberKeypadFieldAppearance>
  );
}
