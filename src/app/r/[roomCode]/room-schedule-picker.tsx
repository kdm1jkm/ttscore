"use client";

import { Eyebrow } from "@/components/ttscore/app-chrome";
import type { generateRoundRobinVariants } from "@/server/tournament";

const optionIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";
const optionActive =
  "border-primary bg-primary text-primary-foreground shadow-sm";

export function RoundRobinSchedulePicker({
  onSelect,
  options,
  selected,
}: {
  onSelect: (index: number) => void;
  options: ReturnType<typeof generateRoundRobinVariants>;
  selected: number;
}) {
  return (
    <div className="grid gap-3 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>경기 순서</Eyebrow>
        <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
          번호 기준
        </span>
      </div>
      <div className="grid gap-2">
        {options.map((option) => (
          <button
            aria-pressed={selected === option.index}
            className={`rounded-md border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
              selected === option.index ? optionActive : optionIdle
            }`}
            key={option.index}
            onClick={() => onSelect(option.index)}
            type="button"
          >
            <span className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] font-extrabold">
              {scheduleOptionText(option.matches)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function scheduleOptionText(
  matches: ReturnType<typeof generateRoundRobinVariants>[number]["matches"],
) {
  return matches
    .map((match) => `${match.playerAId}:${match.playerBId}`)
    .join(" ");
}
