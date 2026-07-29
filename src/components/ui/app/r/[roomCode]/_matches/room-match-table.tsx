import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div: "isolate w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl border border-border/70 bg-card shadow-sm [scrollbar-width:thin] [-webkit-overflow-scrolling:touch]",
  table:
    "isolate mx-auto w-[min(100%,64rem)] table-auto border-separate border-spacing-0 bg-transparent text-sm [&_tbody_td]:border-b [&_tbody_td]:border-border/55 [&_tbody_tr:last-child>td]:border-b-0 [&_thead_th]:border-b [&_thead_th]:border-border/70",
  thead: "bg-muted/80 text-muted-foreground",
  th1: "sticky left-0 z-[70] whitespace-nowrap border-r border-border bg-muted px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2",
  th2: "relative z-0 whitespace-nowrap px-1.5 py-1.5 text-left text-[13px] font-extrabold min-[621px]:py-2",
  th3: "sticky right-0 z-[70] whitespace-nowrap border-l border-border bg-muted px-1.5 py-1.5 text-center text-[13px] font-extrabold min-[621px]:py-2",
} as const;

export const RoomMatchTableAppearance = createAppearance(parts);
