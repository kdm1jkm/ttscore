import type * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SegmentedControl({
  className,
  label,
  ...props
}: React.ComponentProps<"fieldset"> & { label: string }) {
  return (
    <fieldset
      className={cn(
        "m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5",
        className,
      )}
      {...props}
    >
      <legend className="sr-only">{label}</legend>
      {props.children}
    </fieldset>
  );
}

export function SegmentedControlItem({
  active,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { active: boolean }) {
  return (
    <Button
      aria-pressed={active}
      className={cn(
        "h-7 px-3 text-[13px] aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90",
        !active &&
          "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary",
        className,
      )}
      size="sm"
      variant={active ? "default" : "ghost"}
      {...props}
    />
  );
}
