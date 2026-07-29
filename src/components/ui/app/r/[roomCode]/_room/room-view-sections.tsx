import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div1: "grid min-w-0 gap-4",
  div2: "min-w-0 min-[960px]:rounded-2xl min-[960px]:border min-[960px]:border-border/65 min-[960px]:bg-muted/55 min-[960px]:p-3 min-[1280px]:p-5",
  div3: "min-[960px]:hidden",
} as const;

export const RoomViewSectionsAppearance = createAppearance(parts);
