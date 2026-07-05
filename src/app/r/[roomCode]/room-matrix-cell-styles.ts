import type { MatrixCellState } from "./room-matrix-cell-display";

const matrixCellTones: Record<
  MatrixCellState,
  {
    label: string;
    markerClass: string;
    scoreClass: string;
    toneClass: string;
  }
> = {
  "completed-loss": {
    label: "실시(패)",
    markerClass: "h-1.5 w-5 rounded-full bg-ui-danger",
    scoreClass: "text-ui-danger",
    toneClass: "bg-ui-danger-soft text-foreground",
  },
  "completed-win": {
    label: "실시(승)",
    markerClass: "h-1.5 w-5 rounded-full bg-primary",
    scoreClass: "text-primary",
    toneClass: "bg-ui-accent-soft text-foreground",
  },
  "in-progress": {
    label: "실시 중",
    markerClass: "h-1.5 w-5 rounded-full bg-score",
    scoreClass: "text-score",
    toneClass: "bg-ui-warning-soft text-foreground",
  },
  "not-played": {
    label: "미실시",
    markerClass:
      "h-2 w-2 rounded-full border border-muted-foreground/45 bg-transparent",
    scoreClass: "text-muted-foreground/55",
    toneClass: "bg-card text-foreground",
  },
};

export function matrixCellStatusLabel(state: MatrixCellState) {
  return matrixCellTones[state].label;
}

export function matrixCellMarkerClass(state: MatrixCellState) {
  return matrixCellTones[state].markerClass;
}

export function matrixCellScoreClass(state: MatrixCellState) {
  return matrixCellTones[state].scoreClass;
}

export function matchToneClass(state: MatrixCellState) {
  return matrixCellTones[state].toneClass;
}
