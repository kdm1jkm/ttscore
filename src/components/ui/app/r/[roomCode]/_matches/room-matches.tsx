import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  section: "min-w-0",
  panel: "min-w-0 overflow-visible",
  panelBody: "min-w-0 gap-0 p-0",
  div: "grid gap-2 py-3",
} as const;

export const RoomMatchesAppearance = createAppearance(parts);
