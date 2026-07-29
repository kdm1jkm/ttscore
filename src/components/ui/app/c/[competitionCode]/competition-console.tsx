import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  main: "mx-auto grid w-[min(1180px,calc(100%_-_32px))] gap-7 py-10 max-[620px]:w-[min(calc(100%_-_20px),1180px)] max-[620px]:py-5",
  header:
    "competition-hero grid gap-4 rounded-2xl border border-border bg-card px-6 py-7 shadow-[0_18px_44px_rgb(17_24_39_/_7%)] max-[620px]:px-4 max-[620px]:py-5",
  div1: "flex flex-wrap items-start justify-between gap-4",
  div2: "grid gap-2",
  p1: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h1: "m-0 text-[clamp(30px,5vw,54px)] font-black leading-none tracking-[-0.05em]",
  p2: "m-0 text-sm font-bold text-muted-foreground",
  div3: "event-stamp",
  span1: "sr-only",
  p3: "m-0 border-t border-border pt-3 text-sm font-bold text-muted-foreground",
  link1: "font-black text-primary underline underline-offset-4",
  p4: "m-0 border-t border-border pt-3 text-sm font-bold text-muted-foreground",
  link2: "font-black text-primary underline underline-offset-4",
  p5: "m-0 border-t border-border pt-3 text-sm font-bold text-muted-foreground",
  section1:
    "grid gap-4 min-[980px]:grid-cols-[minmax(0,1.12fr)_minmax(18rem,0.88fr)]",
  div4: "grid gap-4",
  section2:
    "grid gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_8px_24px_rgb(17_24_39_/_5%)]",
  div5: "flex flex-wrap items-end justify-between gap-3",
  p6: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h21: "m-0 mt-1 text-xl font-black",
  span2: "font-mono text-xs font-bold text-muted-foreground",
  div6: "grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end",
  label1: "gap-1.5 text-xs font-extrabold",
  select:
    "h-10 rounded-lg border border-input bg-background px-3 text-sm font-bold",
  textarea1:
    "min-h-[30rem] w-full resize-y rounded-xl border border-border bg-[#101820] p-4 font-mono text-[13px] leading-6 text-[#d8f3ef] outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-60",
  p7: "m-0 text-sm font-bold text-primary",
  div7: "flex flex-wrap justify-end gap-2 border-t border-border pt-3",
  section3:
    "grid gap-3 rounded-xl border border-border bg-card p-4 shadow-[0_8px_24px_rgb(17_24_39_/_5%)]",
  p8: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h22: "m-0 mt-1 text-xl font-black",
  label2: "gap-1.5 text-xs font-extrabold",
  textarea2:
    "min-h-36 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
  div8: "flex items-center justify-between gap-3",
  div9: "grid gap-2",
  p9: "m-0 text-sm font-bold text-primary",
  aside: "grid content-start gap-4",
  section4: "grid gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4",
  p10: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h23: "m-0 mt-1 text-xl font-black",
  p11: "m-0 text-sm font-semibold leading-6 text-muted-foreground",
  label3: "gap-1.5 text-xs font-extrabold",
  textarea3:
    "min-h-28 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
  summary: "cursor-pointer text-xs font-extrabold text-primary",
  textarea4:
    "mt-2 min-h-52 w-full rounded-lg border border-border bg-background p-2 font-mono text-[11px] leading-5",
  section5:
    "grid gap-3 rounded-xl border border-primary/30 bg-card p-4 shadow-[0_8px_24px_rgb(17_24_39_/_5%)]",
  h24: "m-0 text-xl font-black",
  p12: "m-0 text-sm font-semibold leading-6 text-muted-foreground",
  p13: "m-0 text-sm font-bold text-primary",
  section6:
    "grid gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_8px_24px_rgb(17_24_39_/_5%)]",
  div10: "flex flex-wrap items-end justify-between gap-3",
  p14: "m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary",
  h25: "m-0 mt-1 text-xl font-black",
  span3: "font-mono text-xs font-bold text-muted-foreground",
  ol: "grid gap-2",
  div11:
    "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-3",
  div12: "flex min-w-0 items-center gap-3",
  span4: "size-2 shrink-0 rounded-full bg-primary",
  div13: "min-w-0",
  strong: "block truncate font-mono text-sm font-black",
  span5: "text-xs font-bold text-muted-foreground",
  p15: "m-0 rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm font-bold text-muted-foreground",
  ul: "m-0 grid gap-1 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs font-bold text-destructive",
} as const;

export const CompetitionConsoleAppearance = createAppearance(parts);
