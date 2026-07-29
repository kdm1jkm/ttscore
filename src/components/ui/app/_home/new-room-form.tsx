import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  panel: "border-t border-primary/70",
  panelBody: "pt-6 max-[620px]:pt-5",
  button: "h-11 w-full",
} as const;

export const NewRoomFormAppearance = createAppearance(parts);
