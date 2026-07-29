import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  shell:
    "grid min-h-dvh place-items-center py-10 max-[620px]:min-h-0 max-[620px]:place-items-stretch max-[620px]:py-5",
  section: "grid w-full max-w-[720px] gap-10 max-[620px]:gap-7",
  div: "grid gap-3 max-[620px]:gap-2",
  h1: "m-0 font-heading text-[clamp(48px,8vw,76px)] font-black leading-none tracking-[-0.035em] text-foreground max-[620px]:text-[clamp(42px,15vw,56px)]",
  p: "m-0 max-w-[560px] text-base font-semibold leading-7 text-ink-soft [word-break:keep-all] max-[620px]:text-[15px] max-[620px]:leading-6",
} as const;

export const PageAppearance = createAppearance(parts);
