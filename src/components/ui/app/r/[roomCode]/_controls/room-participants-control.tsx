import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  div1: "grid w-full min-w-0 list-none gap-3 p-0",
  div2: "flex flex-wrap items-start gap-2",
  span1: "text-[13px] font-bold text-muted-foreground",
  span2: "ml-auto font-mono text-[13px] font-extrabold text-muted-foreground",
  div3: "overflow-x-auto rounded-lg border border-border bg-card",
  table: "w-full min-w-[28rem] border-collapse text-sm",
  thead: "bg-muted/55 text-[12px] font-extrabold text-muted-foreground",
  th1: "w-14 px-3 py-2 text-left font-mono",
  th2: "px-3 py-2 text-left",
  th3: "w-20 px-3 py-2 text-left",
  th4: "w-36 px-3 py-2 text-right",
  tr: "h-10 border-t border-border",
  indexCell:
    "px-3 py-1 align-middle font-mono text-[12px] font-extrabold text-primary",
  nameCell: "min-w-0 px-3 py-1 align-middle",
  valueCell: "px-3 py-1 align-middle",
  strong: "block truncate text-sm font-extrabold text-foreground",
  span3: "block truncate text-xs font-semibold text-muted-foreground",
  span4: "font-mono text-[13px] font-extrabold text-muted-foreground",
  div4: "flex justify-end gap-1.5",
  div5: "w-14",
} as const;

export const RoomParticipantsControlAppearance = createAppearance(parts);
