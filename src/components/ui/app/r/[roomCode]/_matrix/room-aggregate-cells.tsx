import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  headerSummary:
    "px-1 py-1.5 text-center font-extrabold min-[621px]:px-1.5 min-[621px]:py-2",
  headerMatrix:
    "hidden px-2 py-2 text-center text-xs font-extrabold min-[960px]:table-cell",
  cellSummary: "px-1 py-1.5 text-center min-[621px]:px-1.5 min-[621px]:py-2",
  cellMatrix: "hidden bg-card px-2 text-center min-[960px]:table-cell",
  rank: "font-mono font-extrabold text-foreground",
  span1:
    "inline-grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-none",
  strong: "text-sm font-extrabold text-foreground min-[621px]:text-base",
  span2: "text-[11px] font-bold text-muted-foreground/70 min-[621px]:text-xs",
  span3:
    "whitespace-nowrap font-mono text-sm font-extrabold text-foreground min-[621px]:text-base",
} as const;

export const RoomAggregateCellsAppearance = createAppearance(parts);
