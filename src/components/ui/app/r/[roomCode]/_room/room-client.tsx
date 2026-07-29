import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  panel: "min-w-0 overflow-visible",
  panelBody: "min-w-0 pt-0 max-[620px]:pt-0",
  p: "m-0 py-3 text-center text-sm font-extrabold text-muted-foreground",
  link: "grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20",
  house: "h-4 w-4",
  roomTitle: "min-w-0 truncate text-[clamp(22px,3vw,34px)]",
} as const;

export const RoomClientAppearance = createAppearance(parts);
