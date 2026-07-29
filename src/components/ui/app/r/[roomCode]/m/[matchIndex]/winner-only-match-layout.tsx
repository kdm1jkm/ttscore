import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  main: "fixed inset-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3",
  div1: "grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-1.5",
  p: "m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-center text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs",
  section1:
    "grid min-h-0 items-center gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]",
  div2: "grid min-w-3 place-items-center",
  span1:
    "font-mono text-[clamp(22px,5vmin,44px)] font-black text-muted-foreground/45",
  div3: "grid min-h-0 min-w-0 self-center gap-2 rounded-lg border border-border bg-card p-2 text-foreground [grid-template-rows:auto_auto] sm:p-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5",
  strong1:
    "min-w-0 truncate text-center text-lg font-extrabold sm:text-xl [@media(max-height:520px)]:text-sm",
  winnerButton:
    "grid aspect-[4/3] min-h-0 w-full cursor-pointer place-items-center rounded-md border border-border bg-background text-center text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-wait",
  winnerButtonSelected:
    "border-primary bg-primary text-primary-foreground hover:bg-primary",
  span2: "font-mono text-[clamp(30px,8vmin,64px)] font-black leading-none",
  section2: "grid min-h-0 place-items-center",
  div4: "grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch overflow-hidden rounded-xl border-2 border-border bg-card",
  span3:
    "grid place-items-center border-x-2 border-border bg-background px-2 font-mono text-3xl font-black text-muted-foreground/45",
  strong2: "max-w-full truncate text-lg font-extrabold sm:text-2xl",
  span4: "font-mono text-[clamp(56px,18vmin,132px)] font-black leading-none",
  span5: "min-h-5 text-sm font-extrabold opacity-75",
  resultSide: "grid min-w-0 place-items-center gap-3 px-3 py-5 text-center",
  resultWinner: "bg-accent text-accent-foreground",
  resultOther: "bg-card text-foreground",
} as const;

export const WinnerOnlyMatchLayoutAppearance = createAppearance(parts);
