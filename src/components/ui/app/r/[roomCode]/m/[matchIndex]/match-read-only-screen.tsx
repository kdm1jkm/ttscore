import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  main: "fixed inset-0 min-w-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3",
  div1: "grid h-full min-h-0 min-w-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-1.5",
  section:
    "grid h-full min-h-0 min-w-0 place-items-center [container-type:size]",
  div2: "grid aspect-[3/2] w-[min(100%,150cqh,72rem)] min-w-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-2xl border-2 border-border bg-card shadow-lg",
  div3: "grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-2 p-2 sm:gap-3 sm:p-3 [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:p-1.5",
  div4: "grid min-w-0 grid-cols-2 gap-2",
  div5: "grid min-h-0 items-start gap-1 [grid-template-columns:minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,0.6fr)_minmax(0,1fr)] sm:gap-2",
  div6: "grid min-w-0 gap-2 border-t-2 border-border bg-background/70 p-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-3 sm:p-3 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:py-1.5",
  div7: "flex min-w-0 items-center justify-center gap-1.5 px-1 text-center sm:gap-2",
  span1:
    "inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-black leading-none text-primary sm:text-xs",
  span2: "size-2 rounded-full bg-primary",
  strong1:
    "min-w-0 truncate text-sm font-black text-foreground sm:text-xl [@media(max-height:520px)]:text-xs",
  div8: "grid h-full min-h-0 min-w-0 place-items-center overflow-hidden rounded-lg border border-border bg-card px-1 text-foreground shadow-sm",
  span3: "sr-only",
  span4: "font-mono text-[clamp(64px,24vmin,180px)] font-black leading-none",
  div9: "grid h-2/3 min-h-0 min-w-0 place-items-center overflow-hidden rounded-md border border-border bg-muted/55 px-0.5 text-foreground shadow-sm",
  span5: "sr-only",
  span6: "font-mono text-[clamp(32px,12vmin,90px)] font-black leading-none",
  div10:
    "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-muted px-2 py-1.5 text-xs font-extrabold text-muted-foreground sm:text-sm [@media(max-height:520px)]:py-1",
  strong2: "text-foreground",
  ol: "flex min-w-0 list-none justify-center gap-1.5 overflow-x-auto p-0 sm:justify-end",
  setItem:
    "flex min-h-9 min-w-12 items-center justify-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-extrabold",
  setItemActive: "border-primary bg-accent text-foreground",
  setItemIdle: "border-border bg-card text-muted-foreground",
  span7: "font-sans text-[11px]",
} as const;

export const MatchReadOnlyScreenAppearance = createAppearance(parts);
