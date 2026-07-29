import { Eyebrow } from "@/components/ttscore/app-chrome";
import { generatedMatchOrderText } from "../../../../domain/room/schedule/round-robin.ts";
import type { RoundRobinVariant } from "../../../../domain/room/schedule/types.ts";

const optionIdle =
  "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground";
const optionActive = "border-primary bg-primary text-primary-foreground";
const optionBase =
  "grid min-h-13 min-w-0 items-center rounded-md border px-3 py-2 text-left transition-colors motion-reduce:transition-none focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2";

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
    <fieldset className="grid w-full min-w-0 gap-3 border-0 p-0">
      <legend className="m-0 flex w-full flex-wrap items-center justify-between gap-2">
        <Eyebrow>경기 순서</Eyebrow>
        <span className="font-mono text-[13px] font-extrabold text-muted-foreground">
          참가자 번호 기준
        </span>
      </legend>
      <div className="grid gap-2">
        {options.map((option) => {
          const orderText = generatedMatchOrderText(option.matches);

          return (
            <button
              aria-label={`경기 순서 ${orderText}`}
              aria-pressed={selected === option.index}
              className={`${optionBase} ${
                selected === option.index ? optionActive : optionIdle
              }`}
              key={option.index}
              onClick={() => onSelect(option.index)}
              type="button"
            >
              <span className="block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] font-extrabold">
                {orderText}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
