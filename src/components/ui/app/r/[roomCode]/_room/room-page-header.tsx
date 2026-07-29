import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div1: "grid gap-2",
  div2: "grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2",
  div3: "flex min-w-0 shrink-0 items-center justify-end",
  div4: "grid min-w-0 gap-2 min-[760px]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:items-center",
  div5: "flex min-w-0 flex-wrap items-center gap-2",
  div6: "flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-[759px]:justify-start",
} as const;

export const RoomPageHeaderAppearance = createAppearance(parts);
