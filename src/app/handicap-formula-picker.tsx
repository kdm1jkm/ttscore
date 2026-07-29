import { ChoiceGroup } from "@/components/ui/choice-group";
import type { HandicapFormula } from "../domain/room/handicap.ts";

export type HandicapMode = "none" | HandicapFormula;

const handicapModeOptions = [
  { description: null, label: "없음", value: "none" },
  { description: "부수 차이", label: "1+1", value: "1+1" },
  { description: "부수 차이 +1점", label: "2+1", value: "2+1" },
] as const;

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
    <ChoiceGroup
      className="grid-cols-3"
      disabled={disabled}
      label="핸디"
      name={name}
      onValueChange={(mode) => onChange?.(mode)}
      options={handicapModeOptions}
      value={value}
    />
  );
}
