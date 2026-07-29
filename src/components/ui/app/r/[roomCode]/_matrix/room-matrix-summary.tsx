import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  p: "m-0 text-muted-foreground",
  div1: "min-w-0 overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm",
  div2: "w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]",
  table:
    "mx-auto w-[min(100%,34rem)] min-w-[380px] table-auto border-separate border-spacing-0 text-[13px] [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70 min-[621px]:text-sm",
  col1: "w-px",
  col2: "w-14 min-[621px]:w-[11%]",
  col3: "w-20 min-[621px]:w-[16%]",
  col4: "w-20 min-[621px]:w-[16%]",
  col5: "w-20 min-[621px]:w-[16%]",
  thead: "bg-muted/80 text-muted-foreground",
  th: "px-2 py-1.5 text-left font-extrabold min-[621px]:py-2",
  tr: "bg-card",
  td: "whitespace-nowrap px-2 py-1.5 font-extrabold min-[621px]:py-2",
} as const;

export const RoomMatrixSummaryAppearance = createAppearance(parts);
