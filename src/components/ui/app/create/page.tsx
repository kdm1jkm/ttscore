import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  shell:
    "grid min-h-dvh w-[min(960px,calc(100%_-_32px))] gap-6 py-10 pb-16 max-[620px]:w-[calc(100%_-_20px)] max-[620px]:gap-5 max-[620px]:py-6 max-[620px]:pb-10",
  section: "grid min-w-0 gap-6 max-[620px]:gap-5",
  div: "grid max-w-[48rem] gap-2.5",
  p: "m-0 font-mono text-xs font-extrabold uppercase tracking-normal text-primary",
  h1: "m-0 text-[clamp(28px,5vw,44px)] font-black leading-[1.1] text-foreground [word-break:keep-all]",
  output: "m-0 text-sm font-bold text-muted-foreground",
} as const;

export const PageAppearance = createAppearance(parts);
