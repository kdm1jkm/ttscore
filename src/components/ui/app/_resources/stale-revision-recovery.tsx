import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  root: "grid gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm font-semibold text-muted-foreground",
  spaced: "mt-2",
  wide: "sm:col-span-2",
  p1: "m-0 font-black text-primary",
  p2: "m-0",
} as const;

export const StaleRevisionRecoveryAppearance = createAppearance(parts);
