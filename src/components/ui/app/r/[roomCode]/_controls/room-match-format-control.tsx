import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div: "mx-auto grid w-full max-w-[30rem] gap-1.5",
  p: "m-0 text-sm font-bold text-muted-foreground",
} as const;

export const RoomMatchFormatControlAppearance = createAppearance(parts);
