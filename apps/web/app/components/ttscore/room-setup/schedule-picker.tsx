import { generatedMatchOrderText } from "@ttscore/domain/room/schedule/round-robin";
import type { RoundRobinVariant } from "@ttscore/domain/room/schedule/types";
import { Eyebrow } from "@/components/ttscore/app-chrome";

const optionIdle = "text-muted-foreground hover:text-foreground";
const optionActive = "text-foreground shadow-[inset_2px_0_0_var(--primary)]";
const optionBase =
  "grid min-h-11 min-w-0 items-center border-b border-border px-3 py-2 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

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
        <span className="font-mono text-[13px] font-semibold text-muted-foreground">
          참가자 번호 기준
        </span>
      </legend>
      <div className="grid border-t border-border">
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
              <span className="block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] font-semibold">
                {orderText}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
