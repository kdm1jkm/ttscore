"use client";

import { Button } from "@/components/ui/button";

export function ScoreKeypad({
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
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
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
