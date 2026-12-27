import type { MatrixCellState } from "./room-matrix-cell-display";

const matrixCellTones = {
  "completed-loss": {
    label: "실시(패)",
    scoreClass: "text-muted-foreground",
    toneClass: "bg-muted text-foreground",
  },
  "completed-win": {
    label: "실시(승)",
    scoreClass: "text-foreground",
    toneClass: "bg-matrix-win text-foreground",
  },
  "in-progress": {
    label: "실시 중",
    scoreClass: "text-foreground",
    toneClass: "bg-card text-foreground",
  },
  "not-played": {
    label: "미실시",
    scoreClass: "text-muted-foreground",
    toneClass: "bg-card text-foreground",
  },
} satisfies Record<
  MatrixCellState,
  {
    label: string;
    scoreClass: string;
    toneClass: string;
  }
>;

export function matrixCellTone(state: MatrixCellState) {
  return matrixCellTones[state];
}
