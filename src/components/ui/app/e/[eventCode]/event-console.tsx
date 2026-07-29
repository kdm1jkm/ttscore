import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  main: "mx-auto grid w-[min(1120px,calc(100%_-_32px))] gap-7 py-10 max-[620px]:w-[min(calc(100%_-_20px),1120px)] max-[620px]:py-5",
  header:
    "event-hero grid gap-4 rounded-2xl border border-border bg-card px-6 py-7 shadow-[0_18px_44px_rgb(17_24_39_/_7%)] max-[620px]:px-4 max-[620px]:py-5",
  div1: "flex flex-wrap items-start justify-between gap-4",
  div2: "grid gap-2",
  p1: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h1: "m-0 text-[clamp(30px,5vw,54px)] font-black leading-none tracking-[-0.05em]",
  p2: "m-0 text-sm font-bold text-muted-foreground",
  div3: "event-stamp",
  span1: "sr-only",
  p3: "m-0 border-t border-border pt-3 text-sm font-bold text-muted-foreground",
  link: "font-black text-primary underline underline-offset-4",
  form1:
    "grid gap-2 border-t border-border pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end",
  label1: "gap-1 text-xs font-extrabold",
  p4: "m-0 text-xs font-bold text-primary sm:col-span-2",
  section1: "grid gap-4",
  div4: "flex flex-wrap items-end justify-between gap-3",
  p5: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h21: "m-0 mt-1 text-2xl font-black tracking-[-0.03em]",
  span2: "font-mono text-xs font-bold text-muted-foreground",
  ol: "event-rail grid gap-3",
  li: "event-rail-item",
  span3: "event-rail-index",
  article:
    "grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center",
  div5: "grid gap-2",
  div6: "flex flex-wrap items-center gap-2",
  h3: "m-0 text-lg font-black",
  span4:
    "rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-extrabold text-primary",
  p6: "m-0 text-sm font-bold text-muted-foreground",
  p7: "m-0 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm font-bold text-muted-foreground",
  section2: "grid gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4",
  h22: "m-0 text-base font-black",
  p8: "m-0 mt-1 text-sm font-semibold text-muted-foreground",
  form2: "grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end",
  label2: "gap-1 text-xs font-extrabold",
  p9: "m-0 text-xs font-bold text-destructive sm:col-span-2",
} as const;

export const EventConsoleAppearance = createAppearance(parts);
