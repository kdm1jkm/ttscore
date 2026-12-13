import { clampSkillLevel, skillLevels } from "@ttscore/domain/room/handicap";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function SkillLevelButton({
  disabled = false,
  memberName,
  onChange,
  value,
}: {
  disabled?: boolean;
  memberName?: string;
  onChange: (value: number) => void;
  value: number;
}) {
  const [open, setOpen] = useState(false);
  const normalizedValue = clampSkillLevel(value);
  const title = memberName ? `${memberName} 부수` : "부수 선택";

  return (
    <>
      <button
        aria-label={`${title} ${normalizedValue}부`}
        className="grid h-8 min-w-14 place-items-center rounded-md border border-input bg-background px-2 font-mono text-[13px] font-semibold text-foreground shadow-xs transition-colors outline-none hover:border-line-strong hover:bg-accent focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-10"
        disabled={disabled}
        onClick={() => setOpen(true)}
        type="button"
      >
        <span className="inline-flex items-baseline gap-0.5">
          <span>{normalizedValue}</span>
          <span className="text-[11px] font-medium text-muted-foreground">
            부
          </span>
        </span>
      </button>
      {open ? (
        <Dialog closeLabel={`${title} 닫기`} onClose={() => setOpen(false)}>
          <DialogPanel aria-label={title} className="max-w-[20rem] gap-4 p-4">
            <DialogTitle>{title}</DialogTitle>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-foreground/[0.06] p-1">
              {skillLevels.map((level) => {
                const active = normalizedValue === level;
                return (
                  <button
                    aria-label={`${level}부`}
                    aria-pressed={active}
                    className={cn(
                      "grid h-12 min-w-0 place-items-center rounded-md font-mono text-sm transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active
                        ? "bg-background font-semibold text-foreground shadow-xs ring-1 ring-inset ring-foreground/25"
                        : "bg-transparent font-medium text-muted-foreground hover:text-foreground",
                    )}
                    key={level}
                    onClick={() => {
                      onChange(level);
                      setOpen(false);
                    }}
                    type="button"
                  >
                    {level}부
                  </button>
                );
              })}
            </div>
            <Button
              className="w-full"
              onClick={() => setOpen(false)}
              type="button"
              variant="outline"
            >
              닫기
            </Button>
          </DialogPanel>
        </Dialog>
      ) : null}
    </>
  );
}
