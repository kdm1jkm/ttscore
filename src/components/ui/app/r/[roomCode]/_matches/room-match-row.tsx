import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  row: "group",
  rowInProgress: "bg-score/10 text-foreground hover:bg-score/15",
  rowCompleted: "bg-primary/10 text-foreground hover:bg-primary/15",
  rowScheduled: "bg-card text-foreground hover:bg-accent/35",
  stickyCell:
    "sticky left-0 z-[60] min-w-[176px] overflow-hidden border-r border-border bg-card px-1.5 py-2 transition group-hover:bg-card max-[620px]:min-w-[156px]",
  stickyInProgress: "shadow-[inset_3px_0_0_var(--score)]",
  stickyCompleted: "shadow-[inset_3px_0_0_var(--primary)]",
  score:
    "inline-flex min-w-10 justify-center rounded-md border border-border bg-background px-1 py-0.5 font-mono text-[13px] font-extrabold",
  scoreInProgress: "text-score",
  scoreCompleted: "text-primary",
  scoreScheduled: "text-foreground",
  span1:
    "relative z-10 flex min-w-0 items-baseline gap-2 whitespace-nowrap font-extrabold text-foreground",
  span2: "shrink-0 font-mono text-[13px] text-muted-foreground",
  td1: "relative z-0 whitespace-nowrap px-1.5 py-2 align-middle",
  div1: "flex min-w-max items-center justify-start gap-1.5",
  td2: "sticky right-0 z-[60] border-l border-border bg-card px-1.5 py-2 text-center align-middle group-hover:bg-card",
  button: "min-h-11 min-w-11 shrink-0 px-3 text-[12px]",
  span3: "flex min-w-0 items-baseline gap-1.5 truncate",
  span4: "text-muted-foreground",
  div2: "flex min-w-max flex-nowrap gap-1",
  miniCard:
    "inline-flex min-h-9 min-w-9 items-center justify-center rounded-md px-1 font-mono text-[11px] font-extrabold",
  miniCardScored: "bg-muted text-muted-foreground",
  miniCardEmpty: "bg-muted/55 text-muted-foreground/60",
  miniCardEditable:
    "border border-transparent transition hover:border-primary/35 hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25",
} as const;

export const RoomMatchRowAppearance = createAppearance(parts);
