import { createAppearance } from "@/components/ui/appearance/create-appearance";

const parts = {
  p: "m-0 text-muted-foreground",
  div: "w-0 min-w-full max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl border border-border/70 bg-card shadow-sm [scrollbar-width:thin] [-webkit-overflow-scrolling:touch] min-[960px]:mx-auto min-[960px]:w-fit min-[960px]:min-w-0",
  col1: "w-px",
  col2: "w-[72px] min-[621px]:w-28",
  col3: "hidden w-16 min-[960px]:table-column",
  col4: "hidden w-20 min-[960px]:table-column",
  col5: "hidden w-20 min-[960px]:table-column",
  col6: "hidden w-20 min-[960px]:table-column",
  thead: "bg-muted/80 text-muted-foreground",
  th1: "sticky left-0 z-20 whitespace-nowrap bg-muted px-1 py-1 text-center text-[10px] font-extrabold shadow-[1px_0_0_var(--border)] min-[621px]:px-1.5 min-[621px]:py-2 min-[621px]:text-xs",
  th2: "px-1 py-1 text-center text-[10px] font-extrabold min-[621px]:px-2 min-[621px]:py-2 min-[621px]:text-xs",
  th3: "sticky left-0 z-10 whitespace-nowrap bg-muted px-1 py-1 text-left text-[11px] font-black text-foreground shadow-[1px_0_0_var(--border)] min-[621px]:px-1.5 min-[621px]:py-1.5 min-[621px]:text-sm",
} as const;

export const RoomMatrixAppearance = createAppearance(parts);
