import { cn } from "@/lib/utils";
import type { AggregateSortMode } from "./sort-modes.ts";

export function RoomRankSortToggle({
  onStatusSortModeChange,
  statusSortMode,
}: {
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  statusSortMode: AggregateSortMode;
}) {
  const active = statusSortMode === "rank";

  return (
    <button
      aria-checked={active}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-2 rounded-md bg-transparent px-0 text-xs font-medium whitespace-nowrap transition-colors outline-none select-none pointer-coarse:h-12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
      onClick={() => onStatusSortModeChange(active ? "index" : "rank")}
      role="switch"
      type="button"
    >
      <span>순위순</span>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors",
          active ? "bg-foreground/75" : "bg-foreground/15",
        )}
      >
        <span
          className={cn(
            "size-3 rounded-full bg-background shadow-xs transition-transform",
            active ? "translate-x-3.5" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
