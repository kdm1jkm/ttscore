import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  section: "w-fit shrink-0",
} as const;

export const RoomShareAppearance = createAppearance(parts);
