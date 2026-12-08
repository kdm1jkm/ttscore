import type * as React from "react";

import { cn } from "@/lib/utils";

export type ChoiceGroupOption<Value extends string> = {
  description?: React.ReactNode;
  label: React.ReactNode;
  value: Value;
};

export function ChoiceGroup<Value extends string>({
  className,
  disabled = false,
  label,
  name,
  onValueChange,
  options,
  value,
}: {
  className?: string;
  disabled?: boolean;
  label: string;
  name?: string;
  onValueChange: (value: Value) => void;
  options: ReadonlyArray<ChoiceGroupOption<Value>>;
  value: Value;
}) {
  return (
    <fieldset
      className="mx-auto my-0 grid w-full max-w-[30rem] min-w-0 gap-2 border-0 p-0"
      disabled={disabled}
    >
      <legend className="text-[13px] font-medium text-muted-foreground">
        {label}
      </legend>
      <div className={cn("grid min-w-0 border-b border-border", className)}>
        {options.map((option) => {
          const active = option.value === value;
          const content = (
            <span className="grid min-w-0 gap-1">
              <span className="text-[13px] font-semibold leading-none">
                {option.label}
              </span>
              {option.description ? (
                <span className="font-mono text-[11px] font-medium leading-tight text-current/80">
                  {option.description}
                </span>
              ) : null}
            </span>
          );
          const optionClassName = cn(
            "-mb-px grid min-h-12 min-w-0 place-items-center border-b-2 px-3 py-2 text-center transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
            active
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          );

          if (name) {
            return (
              <label
                className={cn(
                  optionClassName,
                  "cursor-pointer has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring",
                )}
                data-disabled={disabled || undefined}
                key={option.value}
              >
                <input
                  checked={active}
                  className="sr-only"
                  disabled={disabled}
                  name={name}
                  onChange={() => onValueChange(option.value)}
                  type="radio"
                  value={option.value}
                />
                {content}
              </label>
            );
          }

          return (
            <button
              aria-pressed={active}
              className={optionClassName}
              disabled={disabled}
              key={option.value}
              onClick={() => onValueChange(option.value)}
              type="button"
            >
              {content}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
