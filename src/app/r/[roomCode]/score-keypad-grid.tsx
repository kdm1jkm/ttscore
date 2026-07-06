"use client";

import { scoreKeypadDigits } from "@/lib/score-keypad";

export function ScoreKeypadGrid({
  buttonClassName,
  onBackspace,
  onClear,
  onDigit,
}: {
  buttonClassName: string;
  onBackspace: () => void;
  onClear: () => void;
  onDigit: (digit: string) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {scoreKeypadDigits.map((digit) => (
        <KeypadButton
          className={buttonClassName}
          key={digit}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </KeypadButton>
      ))}
      <KeypadButton className={buttonClassName} onClick={onBackspace}>
        ←
      </KeypadButton>
      <KeypadButton className={buttonClassName} onClick={() => onDigit("0")}>
        0
      </KeypadButton>
      <KeypadButton className={buttonClassName} onClick={onClear}>
        C
      </KeypadButton>
    </div>
  );
}

function KeypadButton({
  children,
  className,
  onClick,
}: {
  children: string;
  className: string;
  onClick: () => void;
}) {
  return (
    <button className={className} onClick={onClick} type="button">
      {children}
    </button>
  );
}
