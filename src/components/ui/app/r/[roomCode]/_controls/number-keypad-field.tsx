import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div: "grid w-full gap-1.5",
  label: "text-[13px] font-extrabold text-muted-foreground select-none",
  hiddenLabel: "sr-only",
  trigger:
    "grid w-full place-items-center rounded-[6px] border border-input bg-background/70 px-3 py-1 font-mono text-[15px] font-black text-foreground transition-colors outline-none hover:border-primary/45 hover:bg-accent focus-visible:border-ring focus-visible:bg-card focus-visible:ring-3 focus-visible:ring-ring/45 disabled:pointer-events-none disabled:bg-input/50 disabled:opacity-50",
  dense: "h-7 min-w-14 px-2 text-[13px]",
  compact: "h-10 min-w-16",
  regular: "h-[3.25rem] min-w-24",
} as const;

export const NumberKeypadFieldAppearance = createAppearance(parts);
