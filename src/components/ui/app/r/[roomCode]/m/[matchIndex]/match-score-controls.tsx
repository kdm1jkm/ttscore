import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  scoreSide:
    "relative mx-auto grid min-h-0 w-full max-w-sm min-w-0 self-center gap-2 rounded-xl border p-2 text-foreground [grid-template-rows:auto_auto_auto] [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5 lg:max-w-md lg:gap-3 lg:rounded-2xl lg:p-4",
  scoreSideServing: "border-primary/65 bg-primary/5 shadow-md",
  scoreSideIdle: "border-border bg-card",
  span1:
    "pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-primary/35 bg-background px-1.5 py-0.5 text-[10px] font-black leading-none text-primary [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:text-[9px]",
  div1: "flex min-w-0 items-center justify-center gap-1.5",
  strong:
    "min-w-0 truncate text-center text-base font-extrabold sm:text-lg [@media(max-height:520px)]:text-sm lg:text-xl",
  button:
    "mx-auto grid h-[clamp(4rem,18vmin,7rem)] w-[min(100%,7rem)] cursor-pointer grid-rows-[minmax(0,1fr)_auto] place-items-center rounded-lg border border-border bg-background px-2 py-1 text-center text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25 [@media(max-height:520px)]:h-14 lg:h-[clamp(7rem,24vh,11rem)] lg:w-40 lg:rounded-xl",
  span2:
    "self-center font-mono text-[clamp(40px,13vmin,72px)] font-black leading-none [@media(max-height:520px)]:text-5xl",
  span3: "text-[11px] font-extrabold text-muted-foreground",
  span4: "font-mono text-xl font-black leading-none",
  span5: "text-[11px] font-extrabold sm:text-xs",
  stepButton:
    "grid h-11 min-w-0 grid-cols-[auto_auto] place-content-center items-center gap-1 rounded-lg border bg-card px-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 [@media(max-height:520px)]:h-10 lg:h-12",
  stepButtonPlus: "border-primary/45 text-primary",
  stepButtonMinus: "border-border text-muted-foreground",
  div2: "grid grid-cols-2 gap-2",
} as const;

export const MatchScoreControlsAppearance = createAppearance(parts);
