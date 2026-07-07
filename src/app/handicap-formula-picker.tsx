"use client";

import { cn } from "@/lib/utils";
import type { HandicapFormula } from "@/server/room-handicap";

const handicapFormulaOptions = [
  { description: "부수 차이만큼 시작 점수를 줍니다.", value: "1+1" },
  { description: "부수 차이에 1점을 더해 시작 점수를 줍니다.", value: "2+1" },
] as const;

const optionBase =
  "grid min-h-10 cursor-pointer place-items-center rounded-[6px] border px-2 py-1.5 text-center transition focus-within:ring-3 focus-within:ring-ring/20";
const optionIdle =
  "border-transparent text-muted-foreground hover:bg-card hover:text-foreground";
const optionActive =
  "border-primary/35 bg-card text-primary shadow-sm shadow-primary/10";

export function HandicapFormulaPicker({
  disabled = false,
  name,
  onChange,
  value,
}: {
  disabled?: boolean;
  name: string;
  onChange?: (formula: HandicapFormula) => void;
  value: HandicapFormula;
}) {
  const selected = handicapFormulaOptions.find(
    (option) => option.value === value,
  );

  return (
    <fieldset className="m-0 grid min-w-0 gap-1.5 border-0 p-0">
      <legend className="text-[13px] font-extrabold text-muted-foreground">
        핸디 산식
      </legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/55 p-1">
        {handicapFormulaOptions.map((option) => {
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
              <span className="font-mono text-[15px] font-black leading-none">
                {option.value}
              </span>
            </label>
          );
        })}
      </div>
      <p className="m-0 min-h-4 text-[12px] font-bold leading-4 text-muted-foreground [word-break:keep-all]">
        {selected?.description}
      </p>
    </fieldset>
  );
}
