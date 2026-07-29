import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  shell:
    "grid w-[min(1440px,calc(100%_-_32px))] gap-4 py-5 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:gap-3 max-[620px]:py-3",
} as const;

export const RoomPageAppearance = createAppearance(parts);
