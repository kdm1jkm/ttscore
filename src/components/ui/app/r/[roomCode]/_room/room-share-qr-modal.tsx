import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  dialogPanel: "max-w-[360px] gap-3 bg-background",
  div1: "flex justify-end",
  div2: "grid place-items-center rounded-lg border border-border bg-qr-background p-4",
  image: "h-72 w-72 max-w-full",
  div3: "grid h-72 w-72 max-w-full place-items-center text-center text-sm font-bold text-muted-foreground",
} as const;

export const RoomShareQrModalAppearance = createAppearance(parts);
