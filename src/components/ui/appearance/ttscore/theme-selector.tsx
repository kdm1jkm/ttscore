import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div: "fixed bottom-[max(.75rem,env(safe-area-inset-bottom))] right-[max(.75rem,env(safe-area-inset-right))] z-40",
  button:
    "size-11 rounded-full border-border/80 bg-card/95 p-0 shadow-[0_8px_28px_rgb(17_24_39_/_16%)] backdrop-blur-sm hover:border-primary/45",
  dropdownMenuContent: "min-w-0 p-1.5",
  dropdownMenuRadioGroup: "flex items-center gap-1",
  dropdownMenuRadioItem:
    "size-10 justify-center p-0 data-[state=checked]:bg-accent data-[state=checked]:ring-2 data-[state=checked]:ring-primary/45 data-[highlighted]:bg-muted",
  monitor: "size-5",
} as const;

export const ThemeSelectorAppearance = createAppearance(parts);
