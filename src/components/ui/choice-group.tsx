"use client";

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
    <fieldset className="mx-auto my-0 grid w-full max-w-[30rem] min-w-0 gap-1.5 border-0 p-0">
      <legend className="text-[13px] font-extrabold text-muted-foreground">
        {label}
      </legend>
      <div
        className={cn(
          "grid gap-1 rounded-lg border border-border bg-muted/55 p-1",
          className,
        )}
      >
        {options.map((option) => {
          const active = option.value === value;
          const content = (
            <span className="grid gap-1">
              <span className="text-[13px] font-black leading-none">
                {option.label}
              </span>
              {option.description ? (
                <span className="font-mono text-[11px] font-extrabold leading-none opacity-75">
                  {option.description}
                </span>
              ) : null}
            </span>
          );
          const optionClassName = cn(
            "grid min-h-13 place-items-center rounded-[6px] border px-2 py-2 text-center transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 disabled:pointer-events-none disabled:opacity-45",
            active
              ? "border-primary/35 bg-card text-primary shadow-sm shadow-primary/10"
              : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground",
          );

          if (name) {
            return (
              <label
                className={cn(
                  optionClassName,
                  "cursor-pointer focus-within:ring-3 focus-within:ring-ring/20",
                )}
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
