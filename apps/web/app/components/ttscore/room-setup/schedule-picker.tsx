import { generatedMatchOrderText } from "@ttscore/domain/room/schedule/round-robin";
import type { RoundRobinVariant } from "@ttscore/domain/room/schedule/types";
import { cn } from "@/lib/utils";

export function RoundRobinSchedulePicker({
  onSelect,
  options,
  selected,
}: {
  onSelect: (index: number) => void;
  options: RoundRobinVariant[];
  selected: number;
}) {
  return (
    <fieldset className="m-0 grid w-full min-w-0 border-0 p-0">
      <legend className="mb-2 flex w-full flex-wrap items-baseline justify-between gap-2 p-0">
        <span className="text-[13px] font-medium text-foreground">
          경기 순서
        </span>
        <span className="font-mono text-xs font-medium text-muted-foreground">
          참가자 번호 기준
        </span>
      </legend>
      <div className="grid gap-1 rounded-lg bg-foreground/[0.06] p-1">
        {options.map((option) => {
          const orderText = generatedMatchOrderText(option.matches);
          const active = selected === option.index;

          return (
            <button
              aria-label={`경기 순서 ${orderText}`}
              aria-pressed={active}
              className={cn(
                "flex min-h-12 min-w-0 items-center gap-3 rounded-md px-3 py-2 text-left transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active
                  ? "bg-background text-foreground shadow-xs ring-1 ring-inset ring-foreground/25"
                  : "bg-transparent text-muted-foreground hover:text-foreground",
              )}
              key={option.index}
              onClick={() => onSelect(option.index)}
              type="button"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-full border",
                  active
                    ? "border-foreground bg-foreground"
                    : "border-line-strong bg-background",
                )}
              >
                {active ? (
                  <span className="size-1.5 rounded-full bg-background" />
                ) : null}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 break-words font-mono text-[13px] leading-relaxed",
                  active ? "font-semibold" : "font-medium",
                )}
              >
                {orderText}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
