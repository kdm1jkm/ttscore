import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div1: "group relative grid h-full place-items-center",
  span1:
    "absolute right-0 top-0 font-mono text-[11px] font-extrabold leading-none text-muted-foreground/65 max-[620px]:text-[8px]",
  link: "absolute inset-0 rounded-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40",
  span2:
    "absolute right-0 bottom-0 rounded-sm border border-border/70 bg-background/70 px-1 font-bold text-[10px] leading-4 text-muted-foreground transition group-hover:border-primary/40 group-hover:bg-background group-hover:text-primary max-[620px]:text-[8px] max-[620px]:leading-3.5",
  span3:
    "absolute bottom-0 left-0 font-mono text-[10px] font-extrabold leading-4 text-score max-[620px]:text-[8px] max-[620px]:leading-3.5",
  div2: "grid h-full place-items-center gap-1",
  span4:
    "font-mono text-base font-black text-muted-foreground/45 max-[620px]:text-[11px]",
} as const;

export const RoomMatrixCellAppearance = createAppearance(parts);
