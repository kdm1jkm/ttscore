import { ChevronDown, Minus, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function CustomRulePicker<T extends string>({
  label,
  selected,
  initial,
  parse,
  format,
  description,
  preview,
  onChange,
}: {
  label: string;
  selected: string | null;
  initial: string;
  parse: (text: string) => T | null;
  format: (text: string) => string;
  description: (text: string) => string;
  preview: (value: T) => string;
  onChange: (value: T) => void;
}) {
  const displayed = selected ?? initial;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const value = parse(text);
  const next = String(Number(text) + 1);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(shown) => {
        if (shown) setText(displayed);
        setOpen(shown);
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
          className="z-50 w-64 max-w-[calc(100vw-32px)] rounded-lg border border-line-strong bg-background p-4 text-foreground shadow-xs"
        >
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (value) {
                onChange(value);
                setOpen(false);
              }
            }}
          >
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold">{label}</span>
              <span
                aria-live="polite"
                className="break-all text-right text-xs text-muted-foreground"
              >
                {value && preview(value)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                type="button"
                className="size-10"
                aria-label={`${label} 줄이기`}
                disabled={!value || Number(text) <= 1}
                onClick={() => setText(String(Number(text) - 1))}
              >
                <Minus />
              </Button>
              <Input
                aria-label={label}
                className="text-center font-semibold tabular-nums"
                inputMode="numeric"
                autoComplete="off"
                value={text}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setText(e.target.value)}
                aria-invalid={!value}
              />
              <Button
                variant="outline"
                type="button"
                className="size-10"
                aria-label={`${label} 늘리기`}
                disabled={!value || !parse(next)}
                onClick={() => setText(next)}
              >
                <Plus />
              </Button>
            </div>
            {!value && (
              <span role="alert" className="text-xs text-destructive">
                1 이상의 정수를 입력해 주세요.
              </span>
            )}
            <div className="flex justify-end gap-2">
              <Popover.Close asChild>
                <Button variant="ghost" type="button">
                  취소
                </Button>
              </Popover.Close>
              <Button variant="outline" type="submit" disabled={!value}>
                적용
              </Button>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
