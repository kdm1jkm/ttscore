import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  main: "mx-auto w-[min(1120px,calc(100%_-_32px))] py-10 text-sm font-bold text-muted-foreground max-[620px]:w-[min(calc(100%_-_20px),1120px)] max-[620px]:py-5",
} as const;

export const PageAppearance = createAppearance(parts);
