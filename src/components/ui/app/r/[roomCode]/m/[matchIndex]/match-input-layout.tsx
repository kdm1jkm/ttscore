import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  nav: "w-0 min-w-full overflow-x-auto",
  div1: "flex min-w-max gap-1 pb-0.5 lg:gap-1.5",
  setButton:
    "min-h-11 w-16 rounded-lg border px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 [@media(max-height:520px)]:min-h-10 lg:w-20 lg:px-2",
  setButtonActive: "border-primary bg-accent text-foreground",
  setButtonResult:
    "border-border bg-card text-foreground enabled:hover:border-primary/35 enabled:hover:bg-accent",
  setButtonEmpty:
    "border-border bg-background text-muted-foreground enabled:hover:border-primary/30 enabled:hover:bg-accent",
  div2: "flex items-center justify-between gap-1",
  span1: "text-[11px] font-extrabold",
  span2: "size-1.5 rounded-full bg-primary",
  strong: "mt-0.5 block font-mono text-[13px] font-extrabold leading-none",
  div3: "flex min-w-0 items-center gap-2",
  button1: "size-11 [@media(max-height:520px)]:size-10",
  div4: "flex min-w-0 items-center justify-between gap-2",
  button2: "h-11 px-3 [@media(max-height:520px)]:h-10",
  button3: "size-11 [@media(max-height:520px)]:size-10",
  button4: "size-11 [@media(max-height:520px)]:size-10",
  section: "w-full lg:flex lg:h-full lg:items-end",
  div5: "grid w-full gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.45fr)] lg:grid-cols-1 lg:gap-2",
  div6: "grid grid-cols-3 gap-1.5 lg:grid-cols-1 lg:gap-2",
  utilityButton:
    "h-11 min-w-0 gap-1 px-1 text-[11px] leading-none [@media(max-height:520px)]:h-10 lg:h-12 lg:justify-start lg:gap-2 lg:px-3 lg:text-sm",
  serverButton: "border-primary/45 text-primary",
  button5:
    "h-11 w-full [@media(max-height:520px)]:h-10 lg:h-12 disabled:border-border disabled:bg-card disabled:text-muted-foreground disabled:opacity-100",
} as const;

export const MatchInputLayoutAppearance = createAppearance(parts);
