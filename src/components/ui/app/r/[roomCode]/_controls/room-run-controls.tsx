import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  form: "shrink-0",
  div: "shrink-0",
} as const;

export const RoomRunControlsAppearance = createAppearance(parts);
