import type { MatrixCellState } from "./room-matrix-cell-display";

const matrixCellTones = {
  "completed-loss": {
    label: "실시(패)",
    markerClass: "h-1.5 w-5 rounded-full bg-line-strong",
    scoreClass: "text-muted-foreground",
    toneClass: "bg-card text-foreground",
  },
  "completed-win": {
    label: "실시(승)",
    markerClass: "h-1.5 w-5 rounded-full bg-foreground",
    scoreClass: "text-foreground",
    toneClass: "bg-muted text-foreground",
  },
  "in-progress": {
    label: "실시 중",
    markerClass: "h-1.5 w-5 rounded-full border border-foreground",
    scoreClass: "text-foreground",
    toneClass: "bg-card text-foreground",
  },
  "not-played": {
    label: "미실시",
    markerClass:
      "h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent",
    scoreClass: "text-muted-foreground",
    toneClass: "bg-card text-foreground",
  },
} satisfies Record<
  MatrixCellState,
  {
    label: string;
    markerClass: string;
    scoreClass: string;
    toneClass: string;
  }
>;

export function matrixCellTone(state: MatrixCellState) {
  return matrixCellTones[state];
}
