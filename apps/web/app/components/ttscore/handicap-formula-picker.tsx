import type { HandicapFormula } from "@ttscore/domain/room/handicap";
import { ChoiceGroup } from "@/components/ui/choice-group";

export type HandicapMode = "none" | HandicapFormula;

const handicapModeOptions = [
  { description: null, label: "없음", value: "none" },
  { description: "부수 차이", label: "1+1", value: "1+1" },
  { description: "부수 차이 +1점", label: "2+1", value: "2+1" },
] as const;

export function HandicapModePicker({
  disabled = false,
  custom,
  name,
  onChange,
  value,
}: {
  disabled?: boolean;
  custom?: { active: boolean; select: () => void };
  name: string;
  onChange?: (mode: HandicapMode) => void;
  value: HandicapMode;
}) {
  const extra = !handicapModeOptions.some((option) => option.value === value);
  return (
    <ChoiceGroup<HandicapMode | "custom">
      className={custom || extra ? "grid-cols-4 [&>*]:px-1" : "grid-cols-3"}
      disabled={disabled}
      label="핸디"
      name={name}
      onValueChange={(mode) =>
        mode === "custom" ? custom?.select() : onChange?.(mode)
      }
      options={
        custom
          ? [...handicapModeOptions, { label: "기타", value: "custom" }]
          : extra
            ? [...handicapModeOptions, { label: value, value }]
            : handicapModeOptions
      }
      value={custom?.active ? "custom" : value}
    />
  );
}
