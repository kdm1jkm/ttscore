import type * as React from "react";

import { cn } from "@/lib/utils";

export type ChoiceGroupOption<Value extends string> = {
  description?: React.ReactNode;
  label: React.ReactNode;
  value: Value;
};

export function ChoiceGroup<Value extends string>({
  className,
  children,
  disabled = false,
  inline = false,
  label,
  name,
  onValueChange,
  options,
  value,
}: {
  className?: string;
  children?: React.ReactNode;
  disabled?: boolean;
  inline?: boolean;
  label: string;
  name?: string;
  onValueChange: (value: Value) => void;
  options: ReadonlyArray<ChoiceGroupOption<Value>>;
  value: Value;
}) {
  return (
    <fieldset
      className={cn(
        "m-0 grid w-full min-w-0 border-0 p-0",
        inline && "grid-cols-[auto_minmax(0,1fr)] items-center gap-4",
      )}
      disabled={disabled}
    >
      <legend
        className={
          inline
            ? "sr-only"
            : "mb-2 p-0 text-[13px] font-medium text-foreground"
        }
      >
        {label}
      </legend>
      {inline ? (
        <span
          aria-hidden="true"
          className="text-sm font-semibold text-foreground"
        >
          {label}
        </span>
      ) : null}
      <div
        className={cn(
          "grid min-w-0 gap-1 rounded-lg bg-foreground/[0.06] p-1",
          inline && "justify-self-end",
          className,
        )}
      >
        {options.map((option) => {
          const active = option.value === value;
          const content = (
            <span className="grid min-w-0 gap-0.5">
              <span className="text-[13px] font-semibold leading-tight">
                {option.label}
              </span>
              {option.description ? (
                <span
                  className={cn(
                    "font-mono text-[11px] font-medium leading-tight",
                    active ? "text-foreground/70" : "text-muted-foreground",
                  )}
                >
                  {option.description}
                </span>
              ) : null}
            </span>
          );
          const optionClassName = cn(
            "grid min-h-10 min-w-0 place-items-center rounded-md px-3 py-2 text-center transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
            active
              ? "bg-background text-foreground shadow-xs ring-1 ring-inset ring-foreground/25"
              : "bg-transparent text-muted-foreground hover:text-foreground",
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
        {children}
      </div>
    </fieldset>
  );
}
