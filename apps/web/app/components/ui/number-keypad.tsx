import { cn } from "@/lib/utils";
import { scoreKeypadDigits } from "./number-keypad-model.ts";

export type NumberKeypadDigit = (typeof scoreKeypadDigits)[number] | "0";

const defaultButtonClassName =
  "grid h-12 place-items-center bg-background font-mono text-xl font-semibold text-foreground transition-[background-color,transform] hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export function NumberKeypadCore({
  ariaLabel = "숫자 키패드",
  buttonClassName,
  className,
  disabled = false,
  onBackspace,
  onClear,
  onDigit,
}: {
  ariaLabel?: string;
  buttonClassName?: string;
  className?: string;
  disabled?: boolean;
  onBackspace: () => void;
  onClear: () => void;
  onDigit: (digit: NumberKeypadDigit) => void;
}) {
  const keypadButtonClassName = cn(defaultButtonClassName, buttonClassName);

  return (
    <fieldset
      className={cn(
        "grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border shadow-xs",
        className,
      )}
    >
      <legend className="sr-only">{ariaLabel}</legend>
      {scoreKeypadDigits.map((digit) => (
        <KeypadButton
          ariaLabel={`숫자 ${digit}`}
          className={keypadButtonClassName}
          disabled={disabled}
          key={digit}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </KeypadButton>
      ))}
      <KeypadButton
        ariaLabel="한 자리 지우기"
        className={keypadButtonClassName}
        disabled={disabled}
        onClick={onBackspace}
      >
        ←
      </KeypadButton>
      <KeypadButton
        ariaLabel="숫자 0"
        className={keypadButtonClassName}
        disabled={disabled}
        onClick={() => onDigit("0")}
      >
        0
      </KeypadButton>
      <KeypadButton
        ariaLabel="모두 지우기"
        className={keypadButtonClassName}
        disabled={disabled}
        onClick={onClear}
      >
        C
      </KeypadButton>
    </fieldset>
  );
}

function KeypadButton({
  ariaLabel,
  children,
  className,
  disabled,
  onClick,
}: {
  ariaLabel: string;
  children: string;
  className: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={ariaLabel}
      className={className}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
