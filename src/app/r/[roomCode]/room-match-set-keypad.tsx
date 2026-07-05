"use client";

import { Button } from "@/components/ui/button";

export function MatchSetKeypad({
  onApply,
  onBackspace,
  onClear,
  onClose,
  onPushDigit,
  saving,
}: {
  onApply: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onPushDigit: (digit: string) => void;
  saving: boolean;
}) {
  return (
    <div className="grid gap-2 rounded-lg bg-background p-2">
      <div className="grid grid-cols-3 gap-1.5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <KeypadButton key={digit} onClick={() => onPushDigit(digit)}>
            {digit}
          </KeypadButton>
        ))}
        <KeypadButton onClick={onBackspace}>←</KeypadButton>
        <KeypadButton onClick={() => onPushDigit("0")}>0</KeypadButton>
        <KeypadButton onClick={onClear}>C</KeypadButton>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={onClose} type="button" variant="outline">
          취소
        </Button>
        <Button disabled={saving} onClick={onApply} type="button">
          적용
        </Button>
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
      className="grid h-12 place-items-center rounded-lg border border-border bg-card font-mono text-xl font-black text-foreground transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
