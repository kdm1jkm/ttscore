import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  details: "group border-t border-border pt-4",
  summary:
    "flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-1 text-sm font-extrabold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/25 [&::-webkit-details-marker]:hidden",
  span1: "flex min-w-0 items-center gap-2",
  chevronRight: "size-4 shrink-0 transition-transform group-open:rotate-90",
  span2: "shrink-0 font-mono text-[11px] font-bold",
  div1: "grid gap-3 pt-3 min-[680px]:grid-cols-2",
  form: "grid gap-3 rounded-xl border border-border bg-card p-4 shadow-[0_8px_24px_rgb(17_24_39_/_5%)]",
  label: "gap-1.5 text-sm font-extrabold",
  div2: "flex items-center justify-between gap-3",
  p: "m-0 min-h-5 text-xs font-bold text-destructive",
} as const;

export const ResourceLauncherAppearance = createAppearance(parts);
