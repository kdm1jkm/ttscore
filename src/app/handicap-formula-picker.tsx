"use client";

import { cn } from "@/lib/utils";
import type { HandicapFormula } from "@/server/room-handicap";

export type HandicapMode = "none" | HandicapFormula;

const handicapModeOptions = [
  { description: "기본 점수", label: "없음", value: "none" },
  { description: "부수 차이", label: "1+1", value: "1+1" },
  { description: "차이 +1점", label: "2+1", value: "2+1" },
] as const;

const optionBase =
  "grid min-h-13 cursor-pointer place-items-center rounded-[6px] border px-2 py-2 text-center transition focus-within:ring-3 focus-within:ring-ring/20";
const optionIdle =
  "border-transparent text-muted-foreground hover:bg-card hover:text-foreground";
const optionActive =
  "border-primary/35 bg-card text-primary shadow-sm shadow-primary/10";

export function HandicapModePicker({
  disabled = false,
  name,
  onChange,
  value,
}: {
  disabled?: boolean;
  name: string;
  onChange?: (mode: HandicapMode) => void;
  value: HandicapMode;
}) {
  return (
    <fieldset className="mx-auto my-0 grid w-full max-w-[30rem] min-w-0 gap-1.5 border-0 p-0">
      <legend className="text-[13px] font-extrabold text-muted-foreground">
        핸디
      </legend>
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/55 p-1">
        {handicapModeOptions.map((option) => {
          const active = option.value === value;

          return (
            <label
              className={cn(optionBase, active ? optionActive : optionIdle)}
              key={option.value}
            >
              <input
                checked={active}
                className="sr-only"
                disabled={disabled}
                name={name}
                onChange={() => onChange?.(option.value)}
                type="radio"
                value={option.value}
              />
              <span className="grid gap-1">
                <span className="text-[13px] font-black leading-none">
                  {option.label}
                </span>
                <span className="text-[11px] font-extrabold leading-none opacity-75">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
