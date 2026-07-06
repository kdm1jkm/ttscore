import type { MatchStatus } from "@/server/tournament";
import { isFinalMatch } from "./room-match-utils";

export function matchTone(status: MatchStatus) {
  if (status === "in_progress") {
    return {
      rowClass: "bg-score/10 text-foreground hover:bg-score/15",
      scoreClass: "text-score",
      stickyCellClass:
        "bg-card shadow-[inset_3px_0_0_var(--score)] group-hover:bg-card",
    };
  }

  if (isFinalMatch(status)) {
    return {
      rowClass: "bg-primary/10 text-foreground hover:bg-primary/15",
      scoreClass: "text-primary",
      stickyCellClass:
        "bg-card shadow-[inset_3px_0_0_var(--primary)] group-hover:bg-card",
    };
  }

  return {
    rowClass: "bg-card text-foreground hover:bg-accent/35",
    scoreClass: "text-foreground",
    stickyCellClass: "bg-card group-hover:bg-card",
  };
}
