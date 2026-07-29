"use client";

import type * as React from "react";

import { cn } from "@/lib/utils";

export type ChoiceGroupOption<Value extends string> = {
  description?: React.ReactNode;
  label: React.ReactNode;
  value: Value;
};

export function ChoiceGroup<Value extends string>({
  columns = 1,
  disabled = false,
  label,
  name,
  onValueChange,
  options,
  value,
}: {
  columns?: 1 | 2 | 3 | 4 | "four-to-two";
  disabled?: boolean;
  label: string;
  name?: string;
  onValueChange: (value: Value) => void;
  options: ReadonlyArray<ChoiceGroupOption<Value>>;
  value: Value;
}) {
  return (
    <fieldset
      className="mx-auto my-0 grid w-full max-w-[30rem] min-w-0 gap-1.5 border-0 p-0"
      disabled={disabled}
    >
      <legend className="text-[13px] font-extrabold text-muted-foreground">
        {label}
      </legend>
      <div
        className={cn(
          "grid min-w-0 gap-1 rounded-lg border border-border bg-muted/55 p-1",
          {
            "grid-cols-1": columns === 1,
            "grid-cols-2": columns === 2,
            "grid-cols-3": columns === 3,
            "grid-cols-4": columns === 4,
            "grid-cols-4 max-[620px]:grid-cols-2": columns === "four-to-two",
          },
        )}
      >
        {options.map((option) => {
          const active = option.value === value;
          const content = (
            <span className="grid min-w-0 gap-1">
              <span className="text-[13px] font-black leading-none">
                {option.label}
              </span>
              {option.description ? (
                <span className="font-mono text-[11px] font-semibold leading-tight text-current/80">
                  {option.description}
                </span>
              ) : null}
            </span>
          );
          const optionClassName = cn(
            "grid min-h-13 min-w-0 place-items-center rounded-md border px-3 py-2 text-center transition-colors motion-reduce:transition-none focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 data-[disabled]:pointer-events-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
            active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground",
          );

          if (name) {
            return (
              <label
                className={cn(
                  optionClassName,
                  "cursor-pointer focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40 focus-within:ring-offset-2",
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
