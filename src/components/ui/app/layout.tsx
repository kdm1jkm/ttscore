import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  body: "min-h-full flex flex-col",
} as const;

export const LayoutAppearance = createAppearance(parts);
