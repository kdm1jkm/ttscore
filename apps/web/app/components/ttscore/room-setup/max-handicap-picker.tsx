import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

const minMaxHandicap = 0;
const maxMaxHandicap = 10;

function clampHandicap(value: number) {
  return Math.min(maxMaxHandicap, Math.max(minMaxHandicap, Math.trunc(value)));
}

export function MaxHandicapPicker({
  disabled = false,
  onChange,
  value,
}: {
  disabled?: boolean;
  onChange: (value: number) => void;
  value: number;
}) {
  const normalizedValue = clampHandicap(value);

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[13px] font-medium text-foreground">최대 핸디</span>
      <div className="flex items-center gap-2">
        <Button
          aria-label="최대 핸디 1점 줄이기"
          className="size-9 pointer-coarse:size-11"
          disabled={disabled || normalizedValue <= minMaxHandicap}
          onClick={() => onChange(normalizedValue - 1)}
          size="icon"
          type="button"
          variant="outline"
        >
          <Minus />
        </Button>
        <output
          aria-live="polite"
          className="min-w-12 text-center font-mono text-sm font-semibold text-foreground"
        >
          {normalizedValue}점
        </output>
        <Button
          aria-label="최대 핸디 1점 늘리기"
          className="size-9 pointer-coarse:size-11"
          disabled={disabled || normalizedValue >= maxMaxHandicap}
          onClick={() => onChange(normalizedValue + 1)}
          size="icon"
          type="button"
          variant="outline"
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}
