import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  main: "fixed inset-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3 lg:p-5",
  div1: "mx-auto h-full min-h-0 w-full rounded-2xl border border-border bg-card/45 p-2 shadow-sm lg:max-w-6xl lg:rounded-3xl lg:p-4",
  div2: "grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)_auto] [@media(max-height:520px)]:gap-1.5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-3",
  div3: "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 rounded-xl border border-border bg-background/75 p-2 lg:rounded-2xl lg:p-3",
  status:
    "col-span-2 m-0 min-h-5 overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[13px] font-extrabold text-foreground [@media(max-height:520px)]:min-h-4 [@media(max-height:520px)]:text-xs",
  statusHidden: "invisible",
  section:
    "grid min-h-0 items-center gap-1.5 rounded-xl border border-border bg-background/75 p-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3 lg:rounded-2xl lg:p-4",
  div4: "grid place-items-center",
  span: "font-mono text-[clamp(22px,5vmin,44px)] font-black text-muted-foreground/45",
  div5: "rounded-xl border border-border bg-background/75 p-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:min-h-0 lg:items-end lg:rounded-2xl lg:p-3",
} as const;

export const MatchInputClientAppearance = createAppearance(parts);
