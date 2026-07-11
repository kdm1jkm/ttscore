import { ChoiceGroup } from "@/components/ui/choice-group";
import type { HandicapFormula } from "@/server/room-handicap";

export type HandicapMode = "none" | HandicapFormula;

const handicapModeOptions = [
  { description: "기본 점수", label: "없음", value: "none" },
  { description: "부수 차이", label: "1+1", value: "1+1" },
  { description: "차이 +1점", label: "2+1", value: "2+1" },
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
