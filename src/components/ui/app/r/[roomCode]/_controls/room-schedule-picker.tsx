import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  fieldset: "grid w-full min-w-0 gap-3 border-0 p-0",
  legend: "m-0 flex w-full flex-wrap items-center justify-between gap-2",
  span1: "font-mono text-[13px] font-extrabold text-muted-foreground",
  div: "grid gap-2",
  option:
    "grid min-h-13 min-w-0 items-center rounded-md border px-3 py-2 text-left transition-colors motion-reduce:transition-none focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2",
  optionActive: "border-primary bg-primary text-primary-foreground",
  optionIdle:
    "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground",
  span2:
    "block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] font-extrabold",
} as const;

export const RoomSchedulePickerAppearance = createAppearance(parts);
