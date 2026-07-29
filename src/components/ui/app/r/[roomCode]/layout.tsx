import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  shell: "py-5 text-sm font-bold text-muted-foreground max-[620px]:py-3",
} as const;

export const LayoutAppearance = createAppearance(parts);
