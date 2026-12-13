import { ChevronDown, Minus, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CustomRulePicker({
  label,
  selected,
  minimum,
  format,
  description,
  onChange,
  canIncrease,
}: {
  label: string;
  selected: number | null;
  minimum: number;
  format: (value: number) => string;
  description: (value: number) => string;
  onChange: (value: number) => void;
  canIncrease: boolean;
}) {
  const displayed = selected ?? minimum;
  return (
    <Popover.Root
      onOpenChange={(shown) => {
        if (shown && selected === null) onChange(minimum);
      }}
    >
      <Popover.Trigger
        type="button"
        aria-label={`${format(displayed)}, ${description(displayed)}, ${label} 직접 설정`}
        aria-pressed={selected !== null}
        className={cn(
          "flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-md text-[13px] font-semibold focus-visible:outline-ring",
          selected !== null
            ? "bg-background text-foreground shadow-xs ring-1 ring-inset ring-foreground/25"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <span className="grid min-w-0 gap-0.5 break-keep leading-tight [overflow-wrap:anywhere]">
          <span className="flex items-center justify-center gap-1">
            {format(displayed)}
            <ChevronDown aria-hidden className="size-3 shrink-0" />
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">
            {description(displayed)}
          </span>
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 flex w-56 max-w-[calc(100vw-32px)] items-center gap-2 rounded-lg border border-line-strong bg-background p-2 text-foreground shadow-xs"
        >
          <Button
            variant="outline"
            type="button"
            size="icon"
            className="size-10"
            aria-label={`${label} 줄이기`}
            disabled={displayed <= minimum}
            onClick={() => onChange(displayed - 1)}
          >
            <Minus />
          </Button>
          <output
            aria-live="polite"
            className="min-w-0 flex-1 break-keep text-center text-sm font-semibold tabular-nums [overflow-wrap:anywhere]"
          >
            {format(displayed)}
          </output>
          <Button
            variant="outline"
            type="button"
            size="icon"
            className="size-10"
            aria-label={`${label} 늘리기`}
            disabled={!canIncrease}
            onClick={() => onChange(displayed + 1)}
          >
            <Plus />
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
